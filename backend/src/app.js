const express = require("express");
const cors = require("cors");
const multer = require("multer");
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");
const { createWorker } = require("tesseract.js");
const { v4: uuidv4 } = require("uuid");

const app = express();

const PORT = 5000;
const STORAGE_DIR = path.join(__dirname, "..", "storage");

if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));
app.use("/img", express.static(STORAGE_DIR));

const upload = multer({
  dest: STORAGE_DIR,
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
});

const processImageForOcr = async (inputPath, outputPath) => {
  await sharp(inputPath)
    .rotate()
    .resize({
      width: 1800,
      withoutEnlargement: false,
    })
    .grayscale()
    .normalize()
    .sharpen()
    .png()
    .toFile(outputPath);
};

const processImageForDarkScreen = async (inputPath, outputPath) => {
  await sharp(inputPath)
    .rotate()
    .resize({
      width: 1800,
      withoutEnlargement: false,
    })
    .grayscale()
    .negate()
    .normalize()
    .sharpen()
    .png()
    .toFile(outputPath);
};

const runOcr = async (imagePath, lang = "spa+eng") => {
  const worker = await createWorker(lang);

  await worker.setParameters({
    preserve_interword_spaces: "1",
  });

  const result = await worker.recognize(imagePath);

  await worker.terminate();

  const text = result.data.text || "";

  console.log("===== TEXTO OCR =====");
  console.log(text);
  console.log("=====================");

  return text;
};

app.post("/api/ocr", upload.single("image"), async (req, res) => {
  let originalPath = null;
  let processedPath = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        message: "No se recibió ninguna imagen",
      });
    }

    const mode = req.body.mode || "document";
    const lang = req.body.lang || "spa+eng";

    originalPath = req.file.path;

    const processedFileName = `processed-${uuidv4()}.png`;
    processedPath = path.join(STORAGE_DIR, processedFileName);

    if (mode === "dark") {
      await processImageForDarkScreen(originalPath, processedPath);
    } else {
      await processImageForOcr(originalPath, processedPath);
    }

    const text = await runOcr(processedPath, lang);

    return res.json({
      text: text.trim() || "No se detectó texto en la imagen",
      image: `http://localhost:${PORT}/img/${processedFileName}`,
      mode,
      lang,
    });
  } catch (error) {
    console.error("Error OCR:", error);

    return res.status(500).json({
      message: "Error procesando OCR",
      error: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend OCR activo en http://localhost:${PORT}`);
});