// The film's media work on macOS, done by the system's own frameworks: AVFoundation, VideoToolbox, Accelerate, ImageIO
// and Vision. `src/media/native.ts` compiles this file once with `swiftc` and calls it; it is not meant to be run by hand.
//
//   describe                                              names the encoder
//   encode  <out> <width> <height> <rate> <scale> <fast|best>   raw RGBA frames on stdin, rate/scale frames per second
//   mux     <picture> <out>                               copies the picture, encodes the sound: stereo floats, 48 kHz, stdin
//   probe   <file>                                        one line of JSON
//   audio   <file>                                        float32 on stdout: rate, channels, then interleaved samples
//   frames  <video> <folder> <width|0> <matte|-> <all|listed>   PNG files; the frame numbers on stdin, ascending
//   cutout  <video> <out>                                 a grey film, white where there are people

import AVFoundation
import Accelerate
import Foundation
import ImageIO
import UniformTypeIdentifiers
import VideoToolbox
import Vision

struct Failure: Error { let text: String }

func fail(_ text: String) -> Failure { Failure(text: text) }

/// Turns "false, and the reason is over there" into an error that names the step.
func explain(_ step: String, _ error: Error?) -> Failure {
  guard let error = error as NSError? else { return fail("\(step) failed") }
  let cause = (error.userInfo[NSUnderlyingErrorKey] as? NSError).map { " (\($0.domain) \($0.code))" } ?? ""
  return fail("\(step): \(error.localizedDescription)\(cause)")
}

func check(_ image: vImage_Error, _ step: String) throws {
  if image != kvImageNoError { throw fail("\(step): vImage error \(image)") }
}

func check(_ status: OSStatus, _ step: String) throws {
  if status != noErr { throw fail("\(step): error \(status)") }
}

// MARK: Pixels

let BT709: [String: Any] = [
  AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
  AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
  AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
]

/// Full-range RGB to limited-range BT.709 4:2:0. Done here instead of by the encoder, which would also "correct" the
/// transfer curve and shift every colour a little.
struct ToVideo {
  private var info = vImage_ARGBToYpCbCr()

  init() throws {
    var range = vImage_YpCbCrPixelRange(
      Yp_bias: 16, CbCr_bias: 128, YpRangeMax: 235, CbCrRangeMax: 240, YpMax: 235, YpMin: 16, CbCrMax: 240, CbCrMin: 16)
    try check(
      vImageConvert_ARGBToYpCbCr_GenerateConversion(
        kvImage_ARGBToYpCbCrMatrix_ITU_R_709_2, &range, &info, kvImageARGB8888, kvImage420Yp8_CbCr8, vImage_Flags(kvImageNoFlags)),
      "colour conversion")
  }

  mutating func convert(_ rgba: UnsafeMutableRawPointer, into buffer: CVPixelBuffer) throws {
    CVPixelBufferLockBaseAddress(buffer, [])
    defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
    let (width, height) = (CVPixelBufferGetWidth(buffer), CVPixelBufferGetHeight(buffer))
    var source = vImage_Buffer(data: rgba, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width * 4)
    var planes = (0..<2).map { plane in
      vImage_Buffer(
        data: CVPixelBufferGetBaseAddressOfPlane(buffer, plane),
        height: vImagePixelCount(CVPixelBufferGetHeightOfPlane(buffer, plane)),
        width: vImagePixelCount(CVPixelBufferGetWidthOfPlane(buffer, plane)),
        rowBytes: CVPixelBufferGetBytesPerRowOfPlane(buffer, plane))
    }
    let alphaFirst: [UInt8] = [3, 0, 1, 2]
    try check(
      vImageConvert_ARGB8888To420Yp8_CbCr8(&source, &planes[0], &planes[1], &info, alphaFirst, vImage_Flags(kvImageNoFlags)),
      "colour conversion")
  }
}

// MARK: Writing films

/// An H.264 file being written, from pixel buffers in display order.
final class Film {
  private let writer: AVAssetWriter
  private let input: AVAssetWriterInput
  private let adaptor: AVAssetWriterInputPixelBufferAdaptor
  private let ready = DispatchSemaphore(value: 0)
  private var watch: NSKeyValueObservation?
  private let rate: Int32
  private let scale: Int64
  private(set) var count: Int64 = 0

  init(_ path: String, width: Int, height: Int, rate: Int32, scale: Int64, best: Bool) throws {
    self.rate = rate
    self.scale = scale
    let url = URL(fileURLWithPath: path)
    try? FileManager.default.removeItem(at: url)
    writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
    writer.shouldOptimizeForNetworkUse = true

    let fps = Double(rate) / Double(scale)
    var compression: [String: Any] = [
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      AVVideoH264EntropyModeKey: AVVideoH264EntropyModeCABAC,
      AVVideoMaxKeyFrameIntervalKey: Int((fps * 2).rounded()),
      AVVideoExpectedSourceFrameRateKey: Int(fps.rounded()),
      AVVideoAllowFrameReorderingKey: true,
    ]
    func settings(_ extra: [String: Any]) -> [String: Any] {
      [
        AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
        AVVideoColorPropertiesKey: BT709,
        AVVideoCompressionPropertiesKey: compression.merging(extra) { $1 },
      ]
    }
    // Constant quality. 0.85 measures as good as x264 at crf 14 (SSIM 0.9977) and keeps dark gradients free of blocks,
    // which 0.7 does not. The encoder that stands in where there is no media engine only knows bit rates.
    var tuned = settings([AVVideoQualityKey: best ? 0.85 : 0.75])
    if !writer.canApply(outputSettings: tuned, forMediaType: .video) {
      let bits = Double(width * height) * fps * (best ? 0.16 : 0.08)
      tuned = settings([AVVideoAverageBitRateKey: Int(bits)])
    }
    input = AVAssetWriterInput(mediaType: .video, outputSettings: tuned)
    input.expectsMediaDataInRealTime = false
    input.mediaTimeScale = rate
    adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
        kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
      ])
    writer.add(input)
    guard writer.startWriting() else { throw explain("opening \(path)", writer.error) }
    writer.startSession(atSourceTime: .zero)
    watch = input.observe(\.isReadyForMoreMediaData, options: [.new]) { [ready] _, _ in ready.signal() }
  }

  /// An empty buffer from the pool. Its colours are tagged, so that nothing downstream has to guess.
  func blank() throws -> CVPixelBuffer {
    guard let pool = adaptor.pixelBufferPool else { throw explain("encoder", writer.error) }
    var made: CVPixelBuffer?
    try check(CVPixelBufferPoolCreatePixelBuffer(nil, pool, &made), "pixel buffer")
    let buffer = made!
    CVBufferSetAttachment(buffer, kCVImageBufferColorPrimariesKey, kCVImageBufferColorPrimaries_ITU_R_709_2, .shouldPropagate)
    CVBufferSetAttachment(buffer, kCVImageBufferTransferFunctionKey, kCVImageBufferTransferFunction_ITU_R_709_2, .shouldPropagate)
    CVBufferSetAttachment(buffer, kCVImageBufferYCbCrMatrixKey, kCVImageBufferYCbCrMatrix_ITU_R_709_2, .shouldPropagate)
    return buffer
  }

  func append(_ buffer: CVPixelBuffer) throws {
    while !input.isReadyForMoreMediaData {
      if writer.status != .writing { throw explain("encoding frame \(count)", writer.error) }
      _ = ready.wait(timeout: .now() + .milliseconds(100))
    }
    guard adaptor.append(buffer, withPresentationTime: CMTime(value: count * scale, timescale: rate)) else {
      throw explain("encoding frame \(count)", writer.error)
    }
    count += 1
  }

  func finish() async throws {
    if count == 0 { throw fail("no frames were given") }
    input.markAsFinished()
    writer.endSession(atSourceTime: CMTime(value: count * scale, timescale: rate))
    await writer.finishWriting()
    if writer.status != .completed { throw explain("closing the file", writer.error) }
  }
}

/// Fills `into` from stdin. Returns less than `size` only when stdin has ended.
func readIn(_ into: UnsafeMutableRawPointer, _ size: Int) throws -> Int {
  var filled = 0
  while filled < size {
    let got = read(0, into + filled, size - filled)
    if got < 0 && errno == EINTR { continue }
    if got < 0 { throw fail("reading stdin: \(String(cString: strerror(errno)))") }
    if got == 0 { break }
    filled += got
  }
  return filled
}

func encode(_ path: String, width: Int, height: Int, rate: Int32, scale: Int64, best: Bool) async throws {
  // Node hands us a socket. A roomier one costs far fewer trips into the kernel for 8 MB a frame.
  var room: Int32 = 4 << 20
  setsockopt(0, SOL_SOCKET, SO_RCVBUF, &room, socklen_t(MemoryLayout<Int32>.size))

  let film = try Film(path, width: width, height: height, rate: rate, scale: scale, best: best)
  var colours = try ToVideo()
  let size = width * height * 4
  let frame = UnsafeMutableRawPointer.allocate(byteCount: size, alignment: 64)
  defer { frame.deallocate() }
  while true {
    let filled = try readIn(frame, size)
    if filled == 0 { break }
    if filled < size { throw fail("frame \(film.count) is cut short: \(filled) of \(size) bytes") }
    let buffer = try film.blank()
    try colours.convert(frame, into: buffer)
    try film.append(buffer)
  }
  try await film.finish()
  print(film.count)
}

// MARK: Sound

/// Reads any sound file the system knows, at its own rate, as interleaved floats. ExtAudioFile leaves out the silence
/// that AAC and MP3 encoders put in front.
final class Sound {
  private var file: ExtAudioFileRef?
  let rate: Double
  let channels: Int

  init(_ path: String) throws {
    try check(ExtAudioFileOpenURL(URL(fileURLWithPath: path) as CFURL, &file), "opening \(path)")
    var source = AudioStreamBasicDescription()
    var size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
    try check(ExtAudioFileGetProperty(file!, kExtAudioFileProperty_FileDataFormat, &size, &source), "reading \(path)")
    rate = source.mSampleRate
    channels = min(2, Int(source.mChannelsPerFrame))
    var client = Sound.format(rate, channels)
    try check(ExtAudioFileSetProperty(file!, kExtAudioFileProperty_ClientDataFormat, size, &client), "decoding \(path)")
  }

  deinit { if let file { ExtAudioFileDispose(file) } }

  static func format(_ rate: Double, _ channels: Int) -> AudioStreamBasicDescription {
    AudioStreamBasicDescription(
      mSampleRate: rate, mFormatID: kAudioFormatLinearPCM,
      mFormatFlags: kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked,
      mBytesPerPacket: UInt32(4 * channels), mFramesPerPacket: 1, mBytesPerFrame: UInt32(4 * channels),
      mChannelsPerFrame: UInt32(channels), mBitsPerChannel: 32, mReserved: 0)
  }

  /// Fills `into` and returns the sample frames read; 0 at the end.
  func read(_ into: UnsafeMutableRawPointer, _ frames: Int) throws -> Int {
    var count = UInt32(frames)
    var list = AudioBufferList(
      mNumberBuffers: 1,
      mBuffers: AudioBuffer(mNumberChannels: UInt32(channels), mDataByteSize: UInt32(frames * channels * 4), mData: into))
    try check(ExtAudioFileRead(file!, &count, &list), "decoding sound")
    return Int(count)
  }
}

func writeOut(_ data: UnsafeRawPointer, _ size: Int) throws {
  var sent = 0
  while sent < size {
    let put = write(1, data + sent, size - sent)
    if put < 0 && errno == EINTR { continue }
    if put <= 0 { throw fail("writing samples: \(String(cString: strerror(errno)))") }
    sent += put
  }
}

func audio(_ path: String) throws {
  let sound = try Sound(path)
  try writeOut([Float32(sound.rate), Float32(sound.channels)], 8)
  let block = 1 << 16
  let samples = UnsafeMutableRawPointer.allocate(byteCount: block * sound.channels * 4, alignment: 16)
  defer { samples.deallocate() }
  while true {
    let count = try sound.read(samples, block)
    if count == 0 { return }
    try writeOut(samples, count * sound.channels * 4)
  }
}

// MARK: Reading films

func videoTrack(_ asset: AVURLAsset) async throws -> AVAssetTrack {
  do {
    guard let track = try await asset.loadTracks(withMediaType: .video).first else { throw fail("no picture in \(asset.url.path)") }
    return track
  } catch let error as Failure { throw error } catch { throw explain("opening \(asset.url.path)", error) }
}

/// How a phone held the camera: quarter turns, clockwise, that put the picture upright.
func quarterTurns(_ track: AVAssetTrack) async throws -> Int {
  let turn = try await track.load(.preferredTransform)
  return (Int((atan2(turn.b, turn.a) / (.pi / 2)).rounded()) + 4) % 4
}

/// Decoded (or, with no settings, still packed) samples of a track, in the order they are stored or shown.
final class Reel {
  private let reader: AVAssetReader
  private let output: AVAssetReaderTrackOutput
  private let name: String

  init(_ asset: AVURLAsset, _ track: AVAssetTrack, _ settings: [String: Any]?) throws {
    name = asset.url.path
    reader = try AVAssetReader(asset: asset)
    output = AVAssetReaderTrackOutput(track: track, outputSettings: settings)
    output.alwaysCopiesSampleData = false
    reader.add(output)
    guard reader.startReading() else { throw explain("reading \(name)", reader.error) }
  }

  func next() throws -> CMSampleBuffer? {
    if let sample = output.copyNextSampleBuffer() { return sample }
    if reader.status == .failed { throw explain("reading \(name)", reader.error) }
    return nil
  }

  /// Skips the empty marker buffers that a track may hold between its frames.
  func nextFrame() throws -> CVPixelBuffer? {
    while let sample = try next() {
      if let image = CMSampleBufferGetImageBuffer(sample) { return image }
    }
    return nil
  }

  static let bgra: [String: Any] = [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
  ]
}

func probe(_ path: String) async throws {
  let asset = AVURLAsset(url: URL(fileURLWithPath: path), options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
  let sound: Bool, film: AVAssetTrack?, seconds: Double
  do {
    sound = try await !asset.loadTracks(withMediaType: .audio).isEmpty
    film = try await asset.loadTracks(withMediaType: .video).first
    seconds = try await asset.load(.duration).seconds
  } catch { throw explain("opening \(path)", error) }
  if film == nil && !sound { throw fail("\(path) holds neither picture nor sound") }
  var (frames, width, height, fps) = (0, 0, 0, 0.0)
  if let film {
    let (size, turn, rate) = try await film.load(.naturalSize, .preferredTransform, .nominalFrameRate)
    let shown = CGRect(origin: .zero, size: size).applying(turn)
    (width, height, fps) = (Int(shown.width.rounded()), Int(shown.height.rounded()), Double(rate))
    let reel = try Reel(asset, film, nil)
    while let sample = try reel.next() { frames += CMSampleBufferGetNumSamples(sample) }
  }
  let facts: [String: Any] = [
    "frames": frames, "width": width, "height": height, "fps": fps, "seconds": seconds, "audio": sound,
  ]
  print(String(decoding: try JSONSerialization.data(withJSONObject: facts), as: UTF8.self))
}

// MARK: Mux

func mux(_ picture: String, _ out: String) async throws {
  let url = URL(fileURLWithPath: out)
  try? FileManager.default.removeItem(at: url)
  let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
  writer.shouldOptimizeForNetworkUse = true

  let asset = AVURLAsset(url: URL(fileURLWithPath: picture))
  let track = try await videoTrack(asset)
  let format = try await track.load(.formatDescriptions).first
  let film = AVAssetWriterInput(mediaType: .video, outputSettings: nil, sourceFormatHint: format)
  film.expectsMediaDataInRealTime = false
  film.mediaTimeScale = try await track.load(.naturalTimeScale)
  let reel = try Reel(asset, track, nil)

  let voice = AVAssetWriterInput(
    mediaType: .audio,
    outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48_000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 256_000,
    ])
  voice.expectsMediaDataInRealTime = false
  var pcm = Sound.format(48_000, 2)
  var pcmFormat: CMAudioFormatDescription?
  try check(
    CMAudioFormatDescriptionCreate(
      allocator: nil, asbd: &pcm, layoutSize: 0, layout: nil, magicCookieSize: 0, magicCookie: nil, extensions: nil,
      formatDescriptionOut: &pcmFormat), "sound format")

  writer.add(film)
  writer.add(voice)
  guard writer.startWriting() else { throw explain("opening \(out)", writer.error) }
  writer.startSession(atSourceTime: .zero)

  /// Feeds one track whenever the writer asks for more. Both run at once: the writer interleaves, and holds one back
  /// until the other has caught up.
  func feed(_ input: AVAssetWriterInput, _ next: @escaping () throws -> CMSampleBuffer?) async throws {
    let queue = DispatchQueue(label: "feed")
    try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
      var over = false
      func close(_ result: Result<Void, Error>) {
        if over { return }
        over = true
        input.markAsFinished()
        done.resume(with: result)
      }
      input.requestMediaDataWhenReady(on: queue) {
        while !over && input.isReadyForMoreMediaData {
          do {
            guard let sample = try next() else { return close(.success(())) }
            if !input.append(sample) { return close(.failure(explain("writing \(out)", writer.error))) }
          } catch { return close(.failure(error)) }
        }
      }
    }
  }

  var at = 0
  async let filmDone: Void = feed(film) {
    while let sample = try reel.next() { if CMSampleBufferGetNumSamples(sample) > 0 { return sample } }
    return nil
  }
  async let soundDone: Void = feed(voice) {
    let bytes = 4096 * 8
    let memory = UnsafeMutableRawPointer.allocate(byteCount: bytes, alignment: 16)
    let count = try readIn(memory, bytes) / 8
    if count == 0 { memory.deallocate(); return nil }
    var data: CMBlockBuffer?
    try check(
      CMBlockBufferCreateWithMemoryBlock(
        allocator: nil, memoryBlock: memory, blockLength: bytes, blockAllocator: kCFAllocatorMalloc, customBlockSource: nil,
        offsetToData: 0, dataLength: count * 8, flags: 0, blockBufferOut: &data), "sound buffer")
    var sample: CMSampleBuffer?
    try check(
      CMAudioSampleBufferCreateReadyWithPacketDescriptions(
        allocator: nil, dataBuffer: data!, formatDescription: pcmFormat!, sampleCount: count,
        presentationTimeStamp: CMTime(value: CMTimeValue(at), timescale: 48_000), packetDescriptions: nil,
        sampleBufferOut: &sample), "sound buffer")
    at += count
    return sample
  }
  _ = try await (filmDone, soundDone)
  if at == 0 { throw fail("no sound was given") }
  writer.endSession(atSourceTime: try await asset.load(.duration))
  await writer.finishWriting()
  if writer.status != .completed { throw explain("closing \(out)", writer.error) }
}

// MARK: Stills

/// A bitmap that owns its memory: tightly packed, four bytes a pixel.
final class Bitmap {
  let width: Int, height: Int
  let data: UnsafeMutableRawPointer
  var view: vImage_Buffer {
    vImage_Buffer(data: data, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width * 4)
  }

  init(_ width: Int, _ height: Int) {
    (self.width, self.height) = (width, height)
    data = .allocate(byteCount: width * height * 4, alignment: 64)
  }

  deinit { data.deallocate() }

  /// RGBA from a decoded BGRA frame, resized when the sizes differ.
  convenience init(_ frame: CVPixelBuffer, _ width: Int, _ height: Int) throws {
    self.init(width, height)
    CVPixelBufferLockBaseAddress(frame, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(frame, .readOnly) }
    var source = vImage_Buffer(
      data: CVPixelBufferGetBaseAddress(frame), height: vImagePixelCount(CVPixelBufferGetHeight(frame)),
      width: vImagePixelCount(CVPixelBufferGetWidth(frame)), rowBytes: CVPixelBufferGetBytesPerRow(frame))
    var target = view
    let rgba: [UInt8] = [2, 1, 0, 3]
    if source.width == target.width && source.height == target.height {
      try check(vImagePermuteChannels_ARGB8888(&source, &target, rgba, vImage_Flags(kvImageNoFlags)), "reordering colours")
    } else {
      try check(vImageScale_ARGB8888(&source, &target, nil, vImage_Flags(kvImageHighQualityResampling)), "resizing")
      try check(vImagePermuteChannels_ARGB8888(&target, &target, rgba, vImage_Flags(kvImageNoFlags)), "reordering colours")
    }
  }

  /// The same picture, turned clockwise.
  func turned(_ quarters: Int) throws -> Bitmap {
    if quarters == 0 { return self }
    let upright = quarters == 2 ? Bitmap(width, height) : Bitmap(height, width)
    var (source, target) = (view, upright.view)
    let nothing: [UInt8] = [0, 0, 0, 0]
    // vImage counts its quarter turns the other way round.
    let status = vImageRotate90_ARGB8888(&source, &target, UInt8(4 - quarters), nothing, vImage_Flags(kvImageNoFlags))
    try check(status, "turning")
    return upright
  }

  /// Takes the transparency from a grey picture of the same size.
  func cut(by matte: Bitmap) throws {
    var (grey, own) = (matte.view, view)
    // Mask bit 0x1 is the last byte of a pixel, the alpha; the matte's own alpha is first replaced by its green.
    let spread: [UInt8] = [1, 1, 1, 1]
    try check(vImagePermuteChannels_ARGB8888(&grey, &grey, spread, vImage_Flags(kvImageNoFlags)), "matte")
    try check(vImageSelectChannels_ARGB8888(&grey, &own, &own, 0x1, vImage_Flags(kvImageNoFlags)), "matte")
  }

  func write(_ path: String, transparent: Bool) throws {
    let alpha: CGImageAlphaInfo = transparent ? .last : .noneSkipLast
    let bytes = Data(bytesNoCopy: data, count: width * height * 4, deallocator: .none)
    guard
      let provider = CGDataProvider(data: bytes as CFData),
      let image = CGImage(
        width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: width * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: alpha.rawValue),
        provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent),
      let file = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)
    else { throw fail("cannot write \(path)") }
    CGImageDestinationAddImage(file, image, nil)
    if !CGImageDestinationFinalize(file) { throw fail("cannot write \(path)") }
  }
}

func frames(_ video: String, _ folder: String, _ width: Int, _ matte: String?, _ list: [Int]?) async throws {
  let asset = AVURLAsset(url: URL(fileURLWithPath: video))
  let track = try await videoTrack(asset)
  let turns = try await quarterTurns(track)
  let reel = try Reel(asset, track, Reel.bgra)
  var mask: Reel?
  if let matte {
    let other = AVURLAsset(url: URL(fileURLWithPath: matte))
    mask = try Reel(other, try await videoTrack(other), Reel.bgra)
  }

  let cores = ProcessInfo.processInfo.activeProcessorCount
  let slots = DispatchSemaphore(value: cores)
  let group = DispatchGroup()
  let lock = NSLock()
  var broken: Error?
  var written = 0
  var index = 0
  while list == nil || written < list!.count, let frame = try reel.nextFrame() {
    let cover = try mask?.nextFrame()
    if mask != nil && cover == nil { throw fail("the matte ends at frame \(index), before its film") }
    if list == nil || list![written] == index {
      slots.wait()
      if lock.withLock({ broken != nil }) { slots.signal(); break }
      let name = String(format: "%05d.png", written)
      written += 1
      DispatchQueue.global().async(group: group) {
        defer { slots.signal() }
        do {
          var (w, h) = (CVPixelBufferGetWidth(frame), CVPixelBufferGetHeight(frame))
          if turns % 2 == 1 { swap(&w, &h) }
          let wide = width == 0 ? w : width
          let high = width == 0 ? h : max(1, Int((Double(h) * Double(width) / Double(w)).rounded()))
          let picture = try (turns % 2 == 1 ? Bitmap(frame, high, wide) : Bitmap(frame, wide, high)).turned(turns)
          if let cover { try picture.cut(by: Bitmap(cover, wide, high)) }
          try picture.write(folder + "/" + name, transparent: cover != nil)
        } catch { lock.withLock { broken = error } }
      }
    }
    index += 1
  }
  group.wait()
  if let broken { throw broken }
  if let list, written != list.count { throw fail("\(video) ends at frame \(index), before the last one asked for") }
  print(written)
}

// MARK: People

/// Calms a mask over time. Where the picture stands still, a change in the mask is the model wavering, and only a little
/// of it is let through; where the picture moves, the mask follows at once.
final class Steady {
  private let width: Int, height: Int
  private var mask: [UInt8], light: [UInt8], change: [UInt8], smooth: [UInt8]
  private var started = false

  init(_ width: Int, _ height: Int) {
    (self.width, self.height) = (width, height)
    let empty = [UInt8](repeating: 0, count: width * height)
    (mask, light, change, smooth) = (empty, empty, empty, empty)
  }

  func settle(_ fresh: UnsafeMutableRawPointer, on frame: CVPixelBuffer) throws {
    let fresh = fresh.assumingMemoryBound(to: UInt8.self)
    CVPixelBufferLockBaseAddress(frame, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(frame, .readOnly) }
    let luma = CVPixelBufferGetBaseAddressOfPlane(frame, 0)!.assumingMemoryBound(to: UInt8.self)
    let stride = CVPixelBufferGetBytesPerRowOfPlane(frame, 0)
    let (width, height) = (width, height)
    try mask.withUnsafeMutableBufferPointer { mask in
      try light.withUnsafeMutableBufferPointer { light in
        try change.withUnsafeMutableBufferPointer { change in
          try smooth.withUnsafeMutableBufferPointer { smooth in
            for y in 0..<height {
              for x in 0..<width {
                let (i, now) = (y * width + x, luma[y * stride + x])
                change[i] = now > light[i] ? now - light[i] : light[i] - now
                light[i] = now
              }
            }
            // Averaged over a patch, so that film grain does not count as movement.
            var from = vImage_Buffer(
              data: change.baseAddress, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width)
            var to = vImage_Buffer(
              data: smooth.baseAddress, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width)
            try check(
              vImageBoxConvolve_Planar8(&from, &to, nil, 0, 0, 15, 15, 0, vImage_Flags(kvImageEdgeExtend)), "steadying")
            for i in 0..<(width * height) {
              // From a fifth of the change where nothing moves to all of it at 8 levels of brightness.
              let share = started ? min(256, 51 + Int(smooth[i]) * 26) : 256
              let (old, new) = (Int(mask[i]), Int(fresh[i]))
              let step = (new - old) * share
              mask[i] = UInt8(old + (step + (step > 0 ? 255 : -255)) / 256)
              fresh[i] = mask[i]
            }
          }
        }
      }
    }
    started = true
  }
}

func cutout(_ video: String, _ out: String) async throws {
  let asset = AVURLAsset(url: URL(fileURLWithPath: video))
  let track = try await videoTrack(asset)
  if try await quarterTurns(track) != 0 { throw fail("\(video) is stored on its side; encode it upright first") }
  let rate = Double(try await track.load(.nominalFrameRate))
  // 29.97 and its kin are 30000/1001; anything else is taken as it is, to a thousandth.
  let ntsc = (rate * 1.001).rounded()
  let odd = abs(rate - rate.rounded()) > 0.001 && abs(ntsc / 1.001 - rate) < 0.005
  let reel = try Reel(
    asset, track, [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])

  // One request and one handler for the whole film: the model then carries its state from frame to frame, which is what
  // keeps edges from flickering.
  let request = VNGeneratePersonSegmentationRequest()
  request.qualityLevel = .accurate
  request.outputPixelFormat = kCVPixelFormatType_OneComponent8
  let handler = VNSequenceRequestHandler()
  var film: Film?
  var colours = try ToVideo()
  var steady: Steady?
  while let sample = try reel.next() {
    guard let frame = CMSampleBufferGetImageBuffer(sample) else { continue }
    try handler.perform([request], on: sample)
    guard let mask = request.results?.first?.pixelBuffer else { throw fail("Vision gave no mask") }
    let (width, height) = (CVPixelBufferGetWidth(frame), CVPixelBufferGetHeight(frame))
    if film == nil {
      let ticks = Int32(((odd ? ntsc : rate) * 1000).rounded())
      film = try Film(out, width: width, height: height, rate: ticks, scale: odd ? 1001 : 1000, best: true)
    }
    let buffer = try film!.blank()
    let picture = Bitmap(width, height)
    CVPixelBufferLockBaseAddress(mask, .readOnly)
    var small = vImage_Buffer(
      data: CVPixelBufferGetBaseAddress(mask), height: vImagePixelCount(CVPixelBufferGetHeight(mask)),
      width: vImagePixelCount(CVPixelBufferGetWidth(mask)), rowBytes: CVPixelBufferGetBytesPerRow(mask))
    let grey = UnsafeMutableRawPointer.allocate(byteCount: width * height, alignment: 64)
    defer { grey.deallocate() }
    var full = vImage_Buffer(data: grey, height: vImagePixelCount(height), width: vImagePixelCount(width), rowBytes: width)
    let scaled = vImageScale_Planar8(&small, &full, nil, vImage_Flags(kvImageHighQualityResampling))
    CVPixelBufferUnlockBaseAddress(mask, .readOnly)
    try check(scaled, "resizing the mask")
    if steady == nil { steady = Steady(width, height) }
    try steady!.settle(grey, on: frame)
    var target = picture.view
    try check(vImageConvert_Planar8toARGB8888(&full, &full, &full, &full, &target, vImage_Flags(kvImageNoFlags)), "mask")
    try colours.convert(picture.data, into: buffer)
    try film!.append(buffer)
  }
  guard let film else { throw fail("no frames in \(video)") }
  try await film.finish()
  print(film.count)
}

// MARK: Which encoder

func describe() throws {
  let properties = [kVTVideoEncoderSpecification_EnableHardwareAcceleratedVideoEncoder: true] as CFDictionary
  var session: VTCompressionSession?
  try check(
    VTCompressionSessionCreate(
      allocator: nil, width: 1920, height: 1080, codecType: kCMVideoCodecType_H264, encoderSpecification: properties,
      imageBufferAttributes: nil, compressedDataAllocator: nil, outputCallback: nil, refcon: nil,
      compressionSessionOut: &session), "H.264 encoder")
  var value: CFTypeRef?
  VTSessionCopyProperty(
    session!, key: kVTCompressionPropertyKey_UsingHardwareAcceleratedVideoEncoder, allocator: nil, valueOut: &value)
  VTCompressionSessionInvalidate(session!)
  var size = 0
  sysctlbyname("machdep.cpu.brand_string", nil, &size, nil, 0)
  var chip = [CChar](repeating: 0, count: max(1, size))
  sysctlbyname("machdep.cpu.brand_string", &chip, &size, nil, 0)
  let hardware = (value as? Bool) ?? false
  print("VideoToolbox (\(String(cString: chip))\(hardware ? "" : ", in software"))")
}

@main
struct Media {
  static func main() async {
    let words = Array(CommandLine.arguments.dropFirst())
    let given = Array(words.dropFirst())
    func number(_ index: Int) throws -> Int {
      guard let value = Int(given[index]) else { throw fail("\(given[index]) is not a whole number") }
      return value
    }
    do {
      switch (words.first ?? "", given.count) {
      case ("describe", 0): try describe()
      case ("encode", 6):
        try await encode(
          given[0], width: number(1), height: number(2), rate: Int32(number(3)), scale: Int64(number(4)), best: given[5] == "best")
      case ("mux", 2): try await mux(given[0], given[1])
      case ("probe", 1): try await probe(given[0])
      case ("audio", 1): try audio(given[0])
      case ("frames", 5):
        let list = given[4] == "all" ? nil : (readLine() ?? "").split(separator: " ").compactMap { Int($0) }
        try await frames(given[0], given[1], number(2), given[3] == "-" ? nil : given[3], list)
      case ("cutout", 2): try await cutout(given[0], given[1])
      default: throw fail("unknown command: \(words.joined(separator: " "))")
      }
    } catch {
      let text = (error as? Failure)?.text ?? explain(words[0], error).text
      FileHandle.standardError.write(Data((text + "\n").utf8))
      exit(1)
    }
  }
}
