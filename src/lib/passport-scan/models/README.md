# Text models

Two small open models that read a passport page inside the guest's browser. No picture is sent anywhere.

- `finder.onnx`: finds lines of text. PP-OCRv3 mobile detection.
- `reader.onnx`: spells a line out. PP-OCRv3 mobile recognition, with its 6,625 output letters cut down to the 87 in `../letters.ts`.

Both come from PaddleOCR (Copyright PaddlePaddle Authors, Apache License 2.0, https://github.com/PaddlePaddle/PaddleOCR),
as packaged by `rapidocr-onnxruntime` 1.2.3 on PyPI (Apache License 2.0). Changed here: letters cut down and weights stored
in 16 bits, by `scripts/trim-passport-models.py`.
