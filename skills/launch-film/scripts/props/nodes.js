/** Node trees written as nested calls: `n.math("ADD", a, b)`. A value is a number, a list, or an output of another call. */
const isSocket = (v) => v && typeof v === "object" && v.socket;
/** Nodes repeat the names of their sockets, one for every type; only one of them is in use. */
const named = (sockets, name) => {
  const all = Array.from(sockets), found = all.find((s) => s.name === name && s.enabled);
  if (!found) throw new Error(`No socket ${name} among ${all.map((s) => s.name).join(", ")}`);
  return found;
};

export function wire(tree) {
  const add = (type, props = {}, inputs = {}, out = 0) => {
    const node = tree.nodes.new(type);
    for (const [key, value] of Object.entries(props)) node[key] = value;
    for (const [key, value] of Object.entries(inputs)) {
      if (value === undefined) continue;
      const input = /^\d+$/.test(key) ? node.inputs[+key] : named(node.inputs, key);
      if (isSocket(value)) tree.links.new(value.socket, input);
      else input.default_value = value;
    }
    const pick = (name) => ({ socket: node.outputs.length === 0 ? null : typeof name === "number" ? node.outputs[name] : named(node.outputs, name), node, get: pick });
    return pick(out);
  };
  const math = (operation, a, b, c) => add("ShaderNodeMath", { operation }, { 0: a, 1: b, 2: c });
  const vec = (operation, a, b, c) => {
    const alone = ["LENGTH", "DOT_PRODUCT", "DISTANCE"].includes(operation) ? "Value" : "Vector";
    return add("ShaderNodeVectorMath", { operation }, operation === "SCALE" ? { 0: a, Scale: b } : { 0: a, 1: b, 2: c }, alone);
  };
  /** Colours blended by a factor. */
  const mix = (factor, a, b, blend = "MIX") => {
    const node = tree.nodes.new("ShaderNodeMix");
    node.data_type = "RGBA"; node.blend_type = blend;
    for (const [name, value] of [["Factor", factor], ["A", a], ["B", b]]) {
      const input = named(node.inputs, name);
      isSocket(value) ? tree.links.new(value.socket, input) : (input.default_value = value);
    }
    return { socket: named(node.outputs, "Result"), node };
  };
  /** A value moved from one range to another and kept inside it. */
  const range = (value, a, b, c, d) => add("ShaderNodeMapRange", {}, { Value: value, "From Min": a, "From Max": b, "To Min": c, "To Max": d });
  return { add, math, vec, mix, range, link: (from, node, input = 0) => tree.links.new(from.socket, typeof input === "number" ? node.inputs[input] : node.inputs.get(input)) };
}
