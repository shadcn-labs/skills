// The film's media work on Windows, done by the system's own Media Foundation, with GDI+ for the PNG files.
// `src/media/native.ts` compiles this file once with the csc.exe that comes with Windows (so: C# 5, no packages) and
// calls it; it is not meant to be run by hand. The commands are much those of `../macos/media.swift`. `src/media/mp4.ts` finishes
// the MP4 files: Media Foundation's own have the index at the end, and starts that are a little late.
//
//   describe                                              names the encoder
//   encode  <out> <width> <height> <rate> <scale> <fast|best>   raw RGBA frames on stdin, rate/scale frames per second
//   sound   <out>                                         encodes stdin, stereo floats at 48 kHz, as AAC
//   probe   <file>                                        one line of JSON
//   audio   <file>                                        float32 on stdout: rate, channels, then interleaved samples
//   frames  <video> <folder> <width|0> <matte|-> <all|listed>   PNG files; the frame numbers on stdin, ascending

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;

class Failure : Exception { public Failure(string text) : base(text) { } }

// ---- Media Foundation, as far as it is used here. `_VtblGap` skips methods that are not.

[ComImport, Guid("2cd2d921-c447-44a7-a13c-4adabfc247e3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFAttributes {
  void _VtblGap1_4();
  [PreserveSig] int GetUINT32([In] ref Guid key, out int value);
  [PreserveSig] int GetUINT64([In] ref Guid key, out long value);
  void _VtblGap2_1();
  [PreserveSig] int GetGUID([In] ref Guid key, out Guid value);
  void _VtblGap3_2();
  [PreserveSig] int GetAllocatedString([In] ref Guid key, out IntPtr value, out int length);
  void _VtblGap4_7();
  void SetUINT32([In] ref Guid key, int value);
  void SetUINT64([In] ref Guid key, long value);
  void _VtblGap5_1();
  void SetGUID([In] ref Guid key, [In] ref Guid value);
}

[ComImport, Guid("44ae0fa8-ea31-4109-8d2e-4cae4997c555"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFMediaType { }

[ComImport, Guid("045FA593-8799-42b8-BC8D-8968C6453507"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFMediaBuffer {
  void Lock(out IntPtr data, out int room, out int length);
  void Unlock();
  void GetCurrentLength(out int length);
  void SetCurrentLength(int length);
}

[ComImport, Guid("c40a00f2-b93a-4d80-ae8c-5a1c634f58e4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFSample {
  void _VtblGap1_33();
  void SetSampleTime(long time);
  void _VtblGap2_1();
  void SetSampleDuration(long duration);
  void _VtblGap3_2();
  void ConvertToContiguousBuffer(out IMFMediaBuffer buffer);
  void AddBuffer(IMFMediaBuffer buffer);
}

[ComImport, Guid("3137f1cd-fe5e-4805-a5d8-fb477448cb3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFSinkWriter {
  void AddStream(IMFMediaType target, out int stream);
  void SetInputMediaType(int stream, IMFMediaType input, IMFAttributes encoding);
  void BeginWriting();
  void WriteSample(int stream, IMFSample sample);
  void _VtblGap1_2();
  void NotifyEndOfSegment(int stream);
  void _VtblGap2_1();
  void DoFinalize();
}

[ComImport, Guid("70ae66f2-c809-4e4f-8915-bdcb406b7993"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMFSourceReader {
  void _VtblGap1_1();
  void SetStreamSelection(int stream, [MarshalAs(UnmanagedType.Bool)] bool selected);
  [PreserveSig] int GetNativeMediaType(int stream, int index, out IMFMediaType type);
  void GetCurrentMediaType(int stream, out IMFMediaType type);
  [PreserveSig] int SetCurrentMediaType(int stream, IntPtr reserved, IMFMediaType type);
  void _VtblGap2_1();
  void ReadSample(int stream, int control, out int actual, out int flags, out long time, out IMFSample sample);
  void _VtblGap3_2();
  [PreserveSig] int GetPresentationAttribute(int stream, [In] ref Guid key, out Variant value);
}

[StructLayout(LayoutKind.Explicit, Size = 24)]
struct Variant {
  [FieldOffset(0)] public ushort Kind;
  [FieldOffset(8)] public long Number;
}

[StructLayout(LayoutKind.Sequential)]
struct TypeInfo { public Guid Major, Sub; }

static class MF {
  [DllImport("mfplat.dll", PreserveSig = false)] public static extern void MFStartup(int version, int flags);
  [DllImport("mfplat.dll", PreserveSig = false)] static extern void MFCreateMediaType(out IMFMediaType type);
  [DllImport("mfplat.dll", PreserveSig = false)] static extern void MFCreateAttributes(out IMFAttributes attributes, int size);
  [DllImport("mfplat.dll", PreserveSig = false)] static extern void MFCreateSample(out IMFSample sample);
  [DllImport("mfplat.dll", PreserveSig = false)] static extern void MFCreateMemoryBuffer(int size, out IMFMediaBuffer buffer);
  [DllImport("mfplat.dll")]
  static extern int MFTEnumEx(Guid category, int flags, IntPtr input, [In] ref TypeInfo output, out IntPtr found, out int count);
  [DllImport("mfreadwrite.dll", PreserveSig = false, CharSet = CharSet.Unicode)]
  static extern void MFCreateSinkWriterFromURL(string url, IntPtr stream, IMFAttributes attributes, out IMFSinkWriter writer);
  [DllImport("mfreadwrite.dll", PreserveSig = false, CharSet = CharSet.Unicode)]
  public static extern void MFCreateSourceReaderFromURL(string url, IMFAttributes attributes, out IMFSourceReader reader);

  /// A media type or format from its FourCC or number.
  static Guid Kind(int code) { return new Guid(code, 0, 0x10, 0x80, 0, 0, 0xAA, 0, 0x38, 0x9B, 0x71); }
  public static readonly Guid
    Video = Kind(0x73646976), Audio = Kind(0x73647561), H264 = Kind(0x34363248), NV12 = Kind(0x3231564E),
    Aac = Kind(0x1610), Pcm = Kind(1), Float = Kind(3),
    MajorType = new Guid("48eba18e-f8c9-4687-bf11-0a74c9f96a8f"),
    SubType = new Guid("f7e34c9a-42e8-4714-b74b-cb29d72c35e5"),
    BitRate = new Guid("20332624-fb0d-4d9e-bd0d-cbf6786c102e"),
    Interlace = new Guid("e2724bb8-e676-4806-b4b2-a8d6efb44ccd"),
    FrameSize = new Guid("1652c33d-d6b2-4012-b834-72030849a37d"),
    FrameRate = new Guid("c459a2e8-3d2c-4e44-b132-fee5156c7bb0"),
    PixelAspect = new Guid("c6376a1e-8d0a-4027-be45-6d9a0ad39bb6"),
    Profile = new Guid("ad76a80b-2d5c-4e0b-b375-64e520137036"),
    Primaries = new Guid("dbfbe4d7-0740-4ee0-8192-850ab0e21935"),
    Transfer = new Guid("5fb0fce9-be5c-4935-a811-ec838f8eed93"),
    Matrix = new Guid("3e23d450-2c75-4d25-a00e-b91670d12327"),
    Range = new Guid("c21b8ee5-b956-4071-8daf-325edf5cab11"),
    Stride = new Guid("644b4e48-1e02-4516-b0eb-c01ca9d49ac6"),
    Rotation = new Guid("c380465d-2271-428c-9b83-ecea3b4a85c1"),
    Channels = new Guid("37e48bf5-645e-4c5b-89de-ada9e29b696a"),
    SampleRate = new Guid("5faeeae7-0290-4c31-9e8a-c534f68d9dba"),
    Bits = new Guid("f2deb57f-40fa-4764-aa33-ed4f2d1ff669"),
    BlockAlign = new Guid("322de230-9eeb-43bd-ab7a-ff412251541d"),
    BytesPerSecond = new Guid("1aab75c8-cfef-451c-ab95-ac034b8e1731"),
    Hardware = new Guid("a634a91c-822b-41b9-a494-4de4643612b0"),
    Duration = new Guid("6c990d33-bb8e-477a-8598-0d5d96fcd88a"),
    RateControl = new Guid("1c0608e9-370c-4710-8a58-cb6181c42423"),
    Quality = new Guid("fcbf57a3-7ea5-4b0c-9644-69b40c39c391"),
    KeyFrames = new Guid("95f31b26-95a4-41aa-9303-246a7fc6eef1"),
    Cabac = new Guid("ee6cad62-d305-4248-a50e-e1b255f7caf8"),
    Encoders = new Guid("f79eac7d-e545-4387-bdee-d647d7bde42a"),
    FriendlyName = new Guid("314ffbae-5b41-4c95-9c19-4e7d586face3");

  public static IMFAttributes Attributes() { IMFAttributes made; MFCreateAttributes(out made, 8); return made; }
  public static IMFMediaType Type(Guid major, Guid sub) {
    IMFMediaType made;
    MFCreateMediaType(out made);
    Set(made, MajorType, major);
    Set(made, SubType, sub);
    return made;
  }
  public static void Set(object on, Guid key, int value) { ((IMFAttributes)on).SetUINT32(ref key, value); }
  public static void Set(object on, Guid key, Guid value) { ((IMFAttributes)on).SetGUID(ref key, ref value); }
  public static void Set(object on, Guid key, int high, int low) { ((IMFAttributes)on).SetUINT64(ref key, ((long)high << 32) | (uint)low); }
  public static int Get(object on, Guid key, int otherwise) {
    int value;
    return ((IMFAttributes)on).GetUINT32(ref key, out value) >= 0 ? value : otherwise;
  }
  /// Two numbers packed in one, as sizes and rates are.
  public static int[] Pair(object on, Guid key) {
    long value;
    if (((IMFAttributes)on).GetUINT64(ref key, out value) < 0) return new[] { 0, 0 };
    return new[] { (int)(value >> 32), (int)value };
  }

  public static IMFSinkWriter Writer(string path, bool hardware) {
    IMFAttributes options = Attributes();
    Set(options, Hardware, hardware ? 1 : 0);
    IMFSinkWriter writer;
    MFCreateSinkWriterFromURL(Path.GetFullPath(path), IntPtr.Zero, options, out writer);
    return writer;
  }

  public static IMFSample Sample(IMFMediaBuffer buffer, long time, long duration) {
    IMFSample sample;
    MFCreateSample(out sample);
    sample.AddBuffer(buffer);
    sample.SetSampleTime(time);
    sample.SetSampleDuration(duration);
    return sample;
  }
  public static IMFMediaBuffer Buffer(int size) { IMFMediaBuffer made; MFCreateMemoryBuffer(size, out made); return made; }

  /// Gives a COM object back now. Frames are megabytes, and the garbage collector does not see how big they are.
  public static void Drop(object thing) { if (thing != null) Marshal.ReleaseComObject(thing); }

  /// The first H.264 encoder of this kind, or null. 4 is for hardware, 1 for software.
  public static string EncoderName(int kind) {
    const int SortAndFilter = 0x40;
    var output = new TypeInfo { Major = Video, Sub = H264 };
    IntPtr list;
    int count;
    if (MFTEnumEx(Encoders, kind | SortAndFilter, IntPtr.Zero, ref output, out list, out count) < 0 || count == 0) return null;
    string name = null;
    for (int i = 0; i < count; i++) {
      IntPtr pointer = Marshal.ReadIntPtr(list, i * IntPtr.Size);
      IntPtr text;
      int length;
      Guid key = FriendlyName;
      if (name == null && ((IMFAttributes)Marshal.GetObjectForIUnknown(pointer)).GetAllocatedString(ref key, out text, out length) >= 0) {
        name = Marshal.PtrToStringUni(text);
        Marshal.FreeCoTaskMem(text);
      }
      Marshal.Release(pointer);
    }
    Marshal.FreeCoTaskMem(list);
    return name;
  }
}

// ---- Writing

/// An H.264 file being written.
sealed class Film {
  readonly IMFSinkWriter writer;
  readonly int stream, width, height;
  readonly long rate, scale;
  public readonly bool OnHardware;
  public long Count;

  /// Takes the best way that opens: hardware before software, constant quality before a bit rate.
  public static Film Open(string path, int width, int height, int rate, int scale, bool best) {
    Exception last = null;
    foreach (bool hardware in MF.EncoderName(4) == null ? new[] { false } : new[] { true, false }) {
      foreach (bool steady in new[] { true, false }) {
        try { return new Film(path, width, height, rate, scale, best, hardware, steady); }
        catch (COMException error) { last = error; }
      }
    }
    throw new Failure("no H.264 encoder would open: " + last.Message);
  }

  Film(string path, int width, int height, int rate, int scale, bool best, bool hardware, bool steady) {
    this.width = width; this.height = height; this.rate = rate; this.scale = scale;
    OnHardware = hardware;
    writer = MF.Writer(path, hardware);
    try {
      IMFMediaType target = Describe(MF.H264);
      double fps = (double)rate / scale;
      MF.Set(target, MF.BitRate, (int)Math.Min(100e6, width * height * fps * (best ? 0.16 : 0.08)));
      MF.Set(target, MF.Profile, 100);
      writer.AddStream(target, out stream);
      IMFMediaType input = Describe(MF.NV12);
      MF.Set(input, MF.Stride, width);
      IMFAttributes encoding = MF.Attributes();
      MF.Set(encoding, MF.RateControl, steady ? 3 : 2);
      // 95 measures as good as x264 at crf 14 with the software encoder. Hardware is free to read the scale its own way.
      if (steady) MF.Set(encoding, MF.Quality, best ? 95 : 75);
      MF.Set(encoding, MF.KeyFrames, (int)Math.Round(fps * 2));
      MF.Set(encoding, MF.Cabac, 1);
      writer.SetInputMediaType(stream, input, encoding);
      writer.BeginWriting();
    } catch (COMException) {
      // The next attempt opens the same file.
      Marshal.FinalReleaseComObject(writer);
      throw;
    }
  }

  IMFMediaType Describe(Guid format) {
    IMFMediaType type = MF.Type(MF.Video, format);
    MF.Set(type, MF.Interlace, 2);
    MF.Set(type, MF.FrameSize, width, height);
    MF.Set(type, MF.FrameRate, (int)rate, (int)scale);
    MF.Set(type, MF.PixelAspect, 1, 1);
    MF.Set(type, MF.Primaries, 2);
    MF.Set(type, MF.Transfer, 5);
    MF.Set(type, MF.Matrix, 1);
    MF.Set(type, MF.Range, 2);
    return type;
  }

  long Time(long frame) { return (long)Math.Round(frame * 1e7 * scale / rate); }

  /// Blocks while the encoder is behind.
  public void Append(byte[] rgba) {
    int size = width * height * 3 / 2;
    IMFMediaBuffer buffer = MF.Buffer(size);
    IntPtr data;
    int room, length;
    buffer.Lock(out data, out room, out length);
    Colour.ToVideo(rgba, data, width, height);
    buffer.Unlock();
    buffer.SetCurrentLength(size);
    IMFSample sample = MF.Sample(buffer, Time(Count), Time(Count + 1) - Time(Count));
    writer.WriteSample(stream, sample);
    MF.Drop(sample);
    MF.Drop(buffer);
    Count++;
  }

  public void Finish() {
    if (Count == 0) throw new Failure("no frames were given");
    writer.DoFinalize();
    Marshal.FinalReleaseComObject(writer);
  }
}

/// Between full-range RGB and limited-range BT.709 (or, when reading, BT.601), in 16-bit fixed point.
static unsafe class Colour {
  static int Fix(double value) { return (int)Math.Round(value * 65536); }

  public static void ToVideo(byte[] rgba, IntPtr nv12, int width, int height) {
    const double Kr = 0.2126, Kb = 0.0722, Kg = 1 - Kr - Kb;
    const double Y = 219 / 255.0, C = 224 / 255.0;
    int yr = Fix(Y * Kr), yg = Fix(Y * Kg), yb = Fix(Y * Kb);
    // Each colour difference is summed over four pixels, hence the quarter.
    int br = Fix(-C * Kr / (2 * (1 - Kb)) / 4), bg = Fix(-C * Kg / (2 * (1 - Kb)) / 4), bb = Fix(C / 2 / 4);
    int rr = Fix(C / 2 / 4), rg = Fix(-C * Kg / (2 * (1 - Kr)) / 4), rb = Fix(-C * Kb / (2 * (1 - Kr)) / 4);
    int stride = width * 4;
    byte* luma = (byte*)nv12;
    byte* chroma = luma + width * height;
    fixed (byte* pixels = rgba) {
      byte* source = pixels;
      Parallel.For(0, height / 2, pair => {
        byte* a = source + 2L * pair * stride;
        byte* b = a + stride;
        byte* top = luma + 2L * pair * width;
        byte* bottom = top + width;
        byte* colour = chroma + (long)pair * width;
        for (int x = 0; x < width; x += 2, a += 8, b += 8) {
          top[x] = (byte)((yr * a[0] + yg * a[1] + yb * a[2] + (16 << 16) + 32768) >> 16);
          top[x + 1] = (byte)((yr * a[4] + yg * a[5] + yb * a[6] + (16 << 16) + 32768) >> 16);
          bottom[x] = (byte)((yr * b[0] + yg * b[1] + yb * b[2] + (16 << 16) + 32768) >> 16);
          bottom[x + 1] = (byte)((yr * b[4] + yg * b[5] + yb * b[6] + (16 << 16) + 32768) >> 16);
          int r = a[0] + a[4] + b[0] + b[4], g = a[1] + a[5] + b[1] + b[5], z = a[2] + a[6] + b[2] + b[6];
          colour[x] = (byte)((br * r + bg * g + bb * z + (128 << 16) + 32768) >> 16);
          colour[x + 1] = (byte)((rr * r + rg * g + rb * z + (128 << 16) + 32768) >> 16);
        }
      });
    }
  }

  static byte Clamp(int value) { return (byte)(value < 0 ? 0 : value > 255 ? 255 : value); }

  /// NV12 to a BGR bitmap. Colour samples sit on the left pixel of each pair and between two rows, and are interpolated.
  public static void ToRgb(byte* luma, byte* chroma, int stride, Bitmap target, bool hd, bool full) {
    double kr = hd ? 0.2126 : 0.299, kb = hd ? 0.0722 : 0.114, kg = 1 - kr - kb;
    double y = full ? 1 : 255 / 219.0, c = full ? 1 : 255 / 224.0;
    int black = full ? 0 : 16, fy = Fix(y);
    // The colour sums below are eight times too big.
    int rv = Fix(c * 2 * (1 - kr) / 8), bu = Fix(c * 2 * (1 - kb) / 8);
    int gu = Fix(-c * 2 * (1 - kb) * kb / kg / 8), gv = Fix(-c * 2 * (1 - kr) * kr / kg / 8);
    int width = target.Width, height = target.Height, rows = (height + 1) / 2, columns = (width + 1) / 2;
    BitmapData bits = target.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.WriteOnly, target.PixelFormat);
    int step = Image.GetPixelFormatSize(target.PixelFormat) / 8;
    for (int row = 0; row < height; row++) {
      byte* light = luma + (long)row * stride;
      byte* near = chroma + (long)(row / 2) * stride;
      byte* far = chroma + (long)Math.Max(0, Math.Min(rows - 1, row / 2 + (row % 2 == 0 ? -1 : 1))) * stride;
      byte* to = (byte*)bits.Scan0 + (long)row * bits.Stride;
      for (int x = 0; x < width; x++, to += step) {
        int left = x / 2 * 2, right = x % 2 == 0 ? left : Math.Min(columns - 1, x / 2 + 1) * 2;
        int u = 3 * (near[left] + near[right]) + far[left] + far[right] - 1024;
        int v = 3 * (near[left + 1] + near[right + 1]) + far[left + 1] + far[right + 1] - 1024;
        int level = fy * (light[x] - black) + 32768;
        to[0] = Clamp((level + bu * u) >> 16);
        to[1] = Clamp((level + gu * u + gv * v) >> 16);
        to[2] = Clamp((level + rv * v) >> 16);
      }
    }
    target.UnlockBits(bits);
  }
}

// ---- Reading

/// One stream of a file, sample by sample.
sealed class Reel {
  public const int Picture = unchecked((int)0xFFFFFFFC), Sound = unchecked((int)0xFFFFFFFD);
  const int Everything = unchecked((int)0xFFFFFFFE), File = unchecked((int)0xFFFFFFFF);
  const int Broken = 1, Ended = 2, TypeChanged = 0x20;
  readonly IMFSourceReader reader;
  readonly int stream;
  readonly string path;
  public IMFMediaType Type;
  public long Time;

  public Reel(string path, int stream) {
    this.path = path;
    this.stream = stream;
    try { MF.MFCreateSourceReaderFromURL(Path.GetFullPath(path), null, out reader); }
    catch (Exception error) { throw new Failure("opening " + path + ": " + error.Message.Trim()); }
    reader.SetStreamSelection(Everything, false);
    if (Has(stream)) {
      reader.SetStreamSelection(stream, true);
      reader.GetNativeMediaType(stream, 0, out Type);
    }
  }

  public bool Has(int kind) { IMFMediaType type; return reader.GetNativeMediaType(kind, 0, out type) >= 0; }

  /// Asks for decoded samples in one of these formats. The first that works is taken.
  public Reel Decoded(params Guid[] formats) {
    if (Type == null) throw new Failure("no " + (stream == Picture ? "picture" : "sound") + " in " + path);
    Guid major = stream == Picture ? MF.Video : MF.Audio;
    int status = 0;
    foreach (Guid format in formats) {
      status = reader.SetCurrentMediaType(stream, IntPtr.Zero, MF.Type(major, format));
      if (status < 0) continue;
      reader.GetCurrentMediaType(stream, out Type);
      return this;
    }
    throw new Failure("decoding " + path + ": " + Marshal.GetExceptionForHR(status).Message.Trim());
  }

  public double Seconds() {
    Variant value;
    Guid key = MF.Duration;
    Marshal.ThrowExceptionForHR(reader.GetPresentationAttribute(File, ref key, out value));
    return value.Number / 1e7;
  }

  /// The next sample, or null at the end.
  public IMFSample Next() {
    while (true) {
      int actual, flags;
      IMFSample sample;
      try { reader.ReadSample(stream, 0, out actual, out flags, out Time, out sample); }
      catch (COMException error) { throw new Failure("reading " + path + ": " + error.Message.Trim()); }
      if ((flags & Broken) != 0) throw new Failure("reading " + path + ": it is damaged or cut short");
      if ((flags & TypeChanged) != 0) reader.GetCurrentMediaType(stream, out Type);
      if (sample != null) return sample;
      if ((flags & Ended) != 0) return null;
    }
  }
}

/// A decoded frame as the reader handed it over, kept until a thread has time for it.
sealed unsafe class Frame {
  readonly IMFSample sample;
  readonly int width, height, stride, turn;
  readonly bool hd, full;

  public Frame(IMFSample sample, IMFMediaType type, int[] shown, int turn) {
    this.sample = sample;
    this.turn = turn;
    int[] stored = MF.Pair(type, MF.FrameSize);
    width = Math.Min(shown[0], stored[0]);
    height = Math.Min(shown[1], stored[1]);
    stride = Math.Abs(MF.Get(type, MF.Stride, stored[0]));
    int matrix = MF.Get(type, MF.Matrix, 0);
    hd = matrix == 0 ? height >= 720 : matrix == 1;
    full = MF.Get(type, MF.Range, 2) == 1;
  }

  /// Upright, and `wide` pixels wide unless that is 0.
  public Bitmap Picture(int wide) {
    var own = new Bitmap(width, height, PixelFormat.Format32bppRgb);
    IMFMediaBuffer buffer;
    sample.ConvertToContiguousBuffer(out buffer);
    IntPtr data;
    int room, length;
    buffer.Lock(out data, out room, out length);
    // The rows of light may be padded below, to a multiple of 16. The buffer's length tells by how much.
    int rows = length * 2 / 3 / stride;
    Colour.ToRgb((byte*)data, (byte*)data + (long)rows * stride, stride, own, hd, full);
    buffer.Unlock();
    MF.Drop(buffer);
    MF.Drop(sample);
    if (turn == 90) own.RotateFlip(RotateFlipType.Rotate90FlipNone);
    if (turn == 180) own.RotateFlip(RotateFlipType.Rotate180FlipNone);
    if (turn == 270) own.RotateFlip(RotateFlipType.Rotate270FlipNone);
    return wide == 0 ? own : Resized(own, wide, Math.Max(1, (int)Math.Round((double)own.Height * wide / own.Width)));
  }

  public static Bitmap Resized(Bitmap own, int wide, int high) {
    if (own.Width == wide && own.Height == high) return own;
    var small = new Bitmap(wide, high, PixelFormat.Format32bppRgb);
    using (own)
    using (Graphics canvas = Graphics.FromImage(small))
    using (var edges = new ImageAttributes()) {
      canvas.CompositingMode = CompositingMode.SourceCopy;
      canvas.InterpolationMode = InterpolationMode.HighQualityBicubic;
      canvas.PixelOffsetMode = PixelOffsetMode.HighQuality;
      // Without this the outermost pixels are mixed with nothing, and darken.
      edges.SetWrapMode(WrapMode.TileFlipXY);
      canvas.DrawImage(own, new Rectangle(0, 0, wide, high), 0, 0, own.Width, own.Height, GraphicsUnit.Pixel, edges);
    }
    return small;
  }
}

static unsafe class Program {
  static int Fill(Stream from, byte[] into) {
    int filled = 0;
    while (filled < into.Length) {
      int got = from.Read(into, filled, into.Length - filled);
      if (got == 0) break;
      filled += got;
    }
    return filled;
  }

  static void Encode(string path, int width, int height, int rate, int scale, bool best) {
    Film film = Film.Open(path, width, height, rate, scale, best);
    // Read ahead by one frame, so that the pipe is emptied while the last one is still being converted.
    var frames = new[] { new byte[width * height * 4], new byte[width * height * 4] };
    using (Stream input = Console.OpenStandardInput(1 << 20)) {
      Task<int> reading = Task.Run(() => Fill(input, frames[0]));
      for (int turn = 0; ; turn ^= 1) {
        int filled = reading.Result;
        if (filled == 0) break;
        if (filled < frames[turn].Length) {
          throw new Failure("frame " + film.Count + " is cut short: " + filled + " of " + frames[turn].Length + " bytes");
        }
        byte[] next = frames[turn ^ 1];
        reading = Task.Run(() => Fill(input, next));
        film.Append(frames[turn]);
      }
    }
    film.Finish();
    Console.WriteLine(film.Count);
  }

  static void EncodeSound(string path) {
    IMFSinkWriter writer = MF.Writer(path, false);
    IMFMediaType aac = MF.Type(MF.Audio, MF.Aac);
    MF.Set(aac, MF.Bits, 16);
    MF.Set(aac, MF.SampleRate, 48000);
    MF.Set(aac, MF.Channels, 2);
    // 192 kbit/s, the most that Windows' encoder can do.
    MF.Set(aac, MF.BytesPerSecond, 24000);
    int stream;
    writer.AddStream(aac, out stream);
    IMFMediaType pcm = MF.Type(MF.Audio, MF.Pcm);
    MF.Set(pcm, MF.Bits, 16);
    MF.Set(pcm, MF.SampleRate, 48000);
    MF.Set(pcm, MF.Channels, 2);
    MF.Set(pcm, MF.BlockAlign, 4);
    MF.Set(pcm, MF.BytesPerSecond, 48000 * 4);
    writer.SetInputMediaType(stream, pcm, null);
    writer.BeginWriting();
    var block = new byte[4800 * 8];
    var random = new Random(1);
    long heard = 0;
    using (Stream input = Console.OpenStandardInput(1 << 20)) {
      for (int count = Fill(input, block) / 8; count > 0; count = Fill(input, block) / 8) {
        WriteSound(writer, stream, block, count, heard, random);
        heard += count;
      }
    }
    if (heard == 0) throw new Failure("no sound was given");
    writer.DoFinalize();
    Marshal.FinalReleaseComObject(writer);
  }

  /// Floats to 16 bits, all that the encoder takes, with triangular dither so that quiet tails fade and do not crackle.
  static void WriteSound(IMFSinkWriter writer, int stream, byte[] floats, int count, long at, Random random) {
    IMFMediaBuffer buffer = MF.Buffer(count * 4);
    IntPtr data;
    int room, length;
    buffer.Lock(out data, out room, out length);
    fixed (byte* bytes = floats) {
      float* from = (float*)bytes;
      short* to = (short*)data;
      for (int i = 0; i < count * 2; i++) {
        double value = from[i] == 0 ? 0 : from[i] * 32767 + random.NextDouble() - random.NextDouble();
        to[i] = (short)Math.Max(-32768, Math.Min(32767, Math.Round(value)));
      }
    }
    buffer.Unlock();
    buffer.SetCurrentLength(count * 4);
    long start = (long)Math.Round(at * 1e7 / 48000), end = (long)Math.Round((at + count) * 1e7 / 48000);
    IMFSample sample = MF.Sample(buffer, start, end - start);
    writer.WriteSample(stream, sample);
    MF.Drop(sample);
    MF.Drop(buffer);
  }

  static void Probe(string path) {
    var reel = new Reel(path, Reel.Picture);
    bool sound = reel.Has(Reel.Sound);
    int frames = 0;
    int[] size = { 0, 0 }, rate = { 0, 1 };
    if (reel.Type != null) {
      size = MF.Pair(reel.Type, MF.FrameSize);
      rate = MF.Pair(reel.Type, MF.FrameRate);
      if (MF.Get(reel.Type, MF.Rotation, 0) % 180 != 0) Array.Reverse(size);
      for (IMFSample sample = reel.Next(); sample != null; sample = reel.Next()) { frames++; MF.Drop(sample); }
    }
    Console.WriteLine(string.Format(
      CultureInfo.InvariantCulture,
      "{{\"frames\":{0},\"width\":{1},\"height\":{2},\"fps\":{3:R},\"seconds\":{4:R},\"audio\":{5}}}",
      frames, size[0], size[1], rate[1] == 0 ? 0 : (double)rate[0] / rate[1], reel.Seconds(), sound ? "true" : "false"));
  }

  static void Sound(string path) {
    Reel reel = new Reel(path, Reel.Sound).Decoded(MF.Float, MF.Pcm);
    using (var output = new BinaryWriter(new BufferedStream(Console.OpenStandardOutput(), 1 << 16))) {
      IMFSample sample = reel.Next();
      // Read after the first sample: a decoder may only then know what is in the file.
      int channels = MF.Get(reel.Type, MF.Channels, 2), kept = Math.Min(2, channels), bits = MF.Get(reel.Type, MF.Bits, 32);
      if (bits != 32 && bits != 16) throw new Failure(path + ": sound of " + bits + " bits is not supported");
      output.Write((float)MF.Get(reel.Type, MF.SampleRate, 48000));
      output.Write((float)kept);
      for (; sample != null; sample = reel.Next()) {
        IMFMediaBuffer buffer;
        sample.ConvertToContiguousBuffer(out buffer);
        IntPtr data;
        int room, length;
        buffer.Lock(out data, out room, out length);
        int count = length / (channels * bits / 8);
        for (int i = 0; i < count; i++) {
          for (int c = 0; c < kept; c++) {
            int at = i * channels + c;
            output.Write(bits == 32 ? ((float*)data)[at] : ((short*)data)[at] / 32768f);
          }
        }
        buffer.Unlock();
        MF.Drop(buffer);
        MF.Drop(sample);
      }
    }
  }

  static void Frames(string video, string folder, int width, string matte, List<int> list) {
    var reel = new Reel(video, Reel.Picture);
    Reel mask = matte == null ? null : new Reel(matte, Reel.Picture);
    // The size to show, before the decoder rounds it up to whole blocks.
    int[] shown = reel.Type == null ? null : MF.Pair(reel.Type, MF.FrameSize);
    int turn = reel.Type == null ? 0 : MF.Get(reel.Type, MF.Rotation, 0);
    int[] maskShown = mask == null || mask.Type == null ? null : MF.Pair(mask.Type, MF.FrameSize);
    reel.Decoded(MF.NV12);
    if (mask != null) mask.Decoded(MF.NV12);

    var slots = new SemaphoreSlim(Environment.ProcessorCount);
    var work = new List<Task>();
    int written = 0;
    for (int index = 0; list == null || written < list.Count; index++) {
      IMFSample sample = reel.Next();
      if (sample == null) break;
      IMFSample cover = mask == null ? null : mask.Next();
      if (mask != null && cover == null) throw new Failure("the matte ends at frame " + index + ", before its film");
      if (list != null && list[written] != index) { MF.Drop(sample); MF.Drop(cover); continue; }
      string file = Path.Combine(folder, written.ToString("00000") + ".png");
      var frame = new Frame(sample, reel.Type, shown, turn);
      Frame shade = cover == null ? null : new Frame(cover, mask.Type, maskShown, turn);
      written++;
      slots.Wait();
      work.Add(Task.Run(() => {
        try {
          using (Bitmap picture = frame.Picture(width)) {
            if (shade == null) {
              using (Bitmap solid = picture.Clone(new Rectangle(0, 0, picture.Width, picture.Height), PixelFormat.Format24bppRgb)) {
                solid.Save(file, ImageFormat.Png);
              }
            } else {
              using (Bitmap grey = Frame.Resized(shade.Picture(0), picture.Width, picture.Height))
              using (Bitmap cut = Cut(picture, grey)) cut.Save(file, ImageFormat.Png);
            }
          }
        } finally { slots.Release(); }
      }));
    }
    Task.WaitAll(work.ToArray());
    if (list != null && written < list.Count) throw new Failure(video + " ends before frame " + list[written]);
    Console.WriteLine(written);
  }

  /// The picture with the brightness of `grey` for transparency.
  static Bitmap Cut(Bitmap picture, Bitmap grey) {
    var cut = new Bitmap(picture.Width, picture.Height, PixelFormat.Format32bppArgb);
    var all = new Rectangle(0, 0, cut.Width, cut.Height);
    BitmapData a = picture.LockBits(all, ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
    BitmapData b = grey.LockBits(all, ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
    BitmapData to = cut.LockBits(all, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    for (int y = 0; y < all.Height; y++) {
      uint* colour = (uint*)((byte*)a.Scan0 + (long)y * a.Stride);
      uint* shade = (uint*)((byte*)b.Scan0 + (long)y * b.Stride);
      uint* into = (uint*)((byte*)to.Scan0 + (long)y * to.Stride);
      for (int x = 0; x < all.Width; x++) into[x] = (colour[x] & 0xFFFFFF) | (shade[x] & 0xFF00) << 16;
    }
    picture.UnlockBits(a);
    grey.UnlockBits(b);
    cut.UnlockBits(to);
    return cut;
  }

  /// Encodes a few frames for real: a driver can be listed and still not work.
  static void Describe() {
    string file = Path.Combine(Path.GetTempPath(), "launch-film-" + Guid.NewGuid().ToString("N") + ".mp4");
    try {
      Film film = Film.Open(file, 640, 360, 60000, 1000, true);
      for (int i = 0; i < 4; i++) film.Append(new byte[640 * 360 * 4]);
      film.Finish();
      Console.WriteLine("Media Foundation (" + (film.OnHardware ? MF.EncoderName(4) : MF.EncoderName(1) + ", in software") + ")");
    } finally { File.Delete(file); }
  }

  static int Main(string[] given) {
    try {
      const int Version = 0x00020070, Lite = 1;
      MF.MFStartup(Version, Lite);
      switch (given.Length == 0 ? "" : given[0] + given.Length) {
        case "describe1": Describe(); break;
        case "encode7": Encode(given[1], int.Parse(given[2]), int.Parse(given[3]), int.Parse(given[4]), int.Parse(given[5]), given[6] == "best"); break;
        case "sound2": EncodeSound(given[1]); break;
        case "probe2": Probe(given[1]); break;
        case "audio2": Sound(given[1]); break;
        case "frames6":
          List<int> list = null;
          if (given[5] != "all") {
            list = new List<int>();
            foreach (string word in Console.In.ReadToEnd().Split(' ')) list.Add(int.Parse(word));
          }
          Frames(given[1], given[2], int.Parse(given[3]), given[4] == "-" ? null : given[4], list);
          break;
        default: throw new Failure("unknown command: " + string.Join(" ", given));
      }
      return 0;
    } catch (Exception error) {
      Exception cause = error;
      while (cause is AggregateException && cause.InnerException != null) cause = cause.InnerException;
      string step = cause is Failure ? "" : (given.Length == 0 ? "" : given[0] + ": ");
      Console.Error.WriteLine(step + cause.Message.Trim() + (cause is Failure ? "" : "\n" + cause.StackTrace));
      return 1;
    }
  }
}
