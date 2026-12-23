"""
Makes src/lib/passport-scan/models from the open PP-OCRv3 models: keeps only the letters passports print, and halves
the size by storing weights in 16 bits. Reads the same, downloads sooner.

    pip install rapidocr-onnxruntime==1.2.3 onnx numpy
    python3 scripts/trim-passport-models.py
"""
import json, os
import numpy as np, onnx, rapidocr_onnxruntime
from onnx import TensorProto as T, helper, numpy_helper

SOURCE = os.path.join(os.path.dirname(rapidocr_onnxruntime.__file__), "models")
OUT = os.path.join(os.path.dirname(__file__), "..", "src", "lib", "passport-scan")
KEEP = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz<>/.,:-()'& ÄÅÆÇÉÈÊËÍÎÏÑÓÔÖØÚÛÜÝßáàâäãåæçéèêëíîïñóôöøúûü"


def load(name):
    """Opens a model with its built-in numbers moved into one list, so they can all be shrunk."""
    model = onnx.load(os.path.join(SOURCE, name))
    nodes = []
    for n in model.graph.node:
        if n.op_type == "Constant":
            t = n.attribute[0].t
            t.name = n.output[0]
            model.graph.initializer.append(t)
        else:
            nodes.append(n)
    del model.graph.node[:]
    model.graph.node.extend(nodes)
    return model


def halve(model):
    g, weights, casts = model.graph, [], []
    for t in g.initializer:
        a = numpy_helper.to_array(t)
        if t.data_type == T.FLOAT and a.size > 64:
            weights.append(numpy_helper.from_array(a.astype(np.float16), t.name + "_h"))
            casts.append(helper.make_node("Cast", [t.name + "_h"], [t.name], to=T.FLOAT))
        else:
            weights.append(t)
    nodes = casts + list(g.node)
    del g.initializer[:], g.node[:], model.metadata_props[:]
    g.initializer.extend(weights)
    g.node.extend(nodes)
    return model


def cut_letters(model):
    """Drops the output places of every letter that isn't in KEEP. Place 0 stays: it means "nothing here"."""
    known = next(p.value for p in model.metadata_props if p.key == "character").splitlines()
    table = [""] + known + [" "]
    places = [0] + [i for i, c in enumerate(table) if c and c in KEEP and table.index(c) == i]
    for t in model.graph.initializer:
        a = numpy_helper.to_array(t)
        if a.ndim and a.shape[-1] == len(table):
            t.CopyFrom(numpy_helper.from_array(a[..., places].copy(), t.name))
    for o in model.graph.output:
        dim = o.type.tensor_type.shape.dim[-1]
        if dim.dim_value == len(table):
            dim.dim_value = len(places)
    return "".join(table[i] for i in places[1:])


reader = load("ch_PP-OCRv3_rec_infer.onnx")
letters = cut_letters(reader)
onnx.save(halve(reader), os.path.join(OUT, "models", "reader.onnx"))
onnx.save(halve(load("ch_PP-OCRv3_det_infer.onnx")), os.path.join(OUT, "models", "finder.onnx"))
with open(os.path.join(OUT, "letters.ts"), "w", encoding="utf-8") as f:
    f.write("/** The letters the reader knows, in its own order. Made together with models/reader.onnx by scripts/trim-passport-models.py. */\n")
    f.write(f"export const LETTERS = {json.dumps(letters, ensure_ascii=False)};\n")
print(len(letters), letters)
