import { useCallback, useRef, useState } from "react";
import Webcam from "react-webcam";
import axios from "axios";
import "./App.css";

const API_URL = "http://localhost:5000/api/ocr";

function dataURLtoFile(dataUrl, filename) {
  const arr = dataUrl.split(",");
  const mimeMatch = arr[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const bstr = atob(arr[1]);

  let n = bstr.length;
  const u8arr = new Uint8Array(n);

  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }

  return new File([u8arr], filename, { type: mime });
}

function App() {
  const webcamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [previewImage, setPreviewImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [textOcr, setTextOcr] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState("document");
  const [lang, setLang] = useState("spa+eng");

  const videoConstraints = {
    width: 1920,
    height: 1080,
    facingMode: "user",
  };

  const sendImageToOcr = async (file, previewUrl) => {
    setLoading(true);
    setTextOcr("");
    setProcessedImage(null);

    try {
      const formData = new FormData();

      formData.append("image", file);
      formData.append("mode", mode);
      formData.append("lang", lang);

      const response = await axios.post(API_URL, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setPreviewImage(previewUrl);
      setProcessedImage(response.data.image);
      setTextOcr(response.data.text);
    } catch (error) {
      console.error(error);
      setTextOcr("Ocurrió un error al procesar la imagen.");
    } finally {
      setLoading(false);
    }
  };

  const capture = useCallback(async () => {
    const imageSrc = webcamRef.current?.getScreenshot();

    if (!imageSrc) {
      alert("No se pudo capturar la imagen. Revisa permisos de la cámara.");
      return;
    }

    const file = dataURLtoFile(imageSrc, "capture.jpeg");

    await sendImageToOcr(file, imageSrc);
  }, [mode, lang]);

  const upload = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    await sendImageToOcr(file, previewUrl);

    event.target.value = "";
  };

  return (
    <main className="page">
      <section className="layout">
        <div className="card">
          <h2>Cámara</h2>

          <Webcam
            audio={false}
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            screenshotQuality={1}
            videoConstraints={videoConstraints}
            forceScreenshotSourceSize={true}
            className="webcam"
          />

          <div className="actions">
            <button onClick={capture} disabled={loading}>
              Capturar
            </button>

            <button onClick={() => fileInputRef.current.click()} disabled={loading}>
              Subir imagen
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={upload}
            />
          </div>
        </div>

        <div className="card">
          <h2>Resultado</h2>

          {loading && <div className="loader">Procesando OCR...</div>}

          {!loading && !previewImage && (
            <p className="empty">Aún no hay imagen procesada.</p>
          )}

          {!loading && previewImage && (
            <>
              <div className="images">
                <div>
                  <h3>Original</h3>
                  <img src={previewImage} alt="Original" />
                </div>

                {processedImage && (
                  <div>
                    <h3>Procesada</h3>
                    <img src={processedImage} alt="Procesada" />
                  </div>
                )}
              </div>

              <h3>Texto detectado</h3>

              <pre className="ocr-text">{textOcr}</pre>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;