
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Video upload settings
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "video/mp4",
      "video/quicktime",
      "video/x-m4v"
    ];

    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported video format"));
    }
  }
});

// Home API
app.get("/", (req, res) => {
  res.json({
    name: "KhmerDub AI",
    status: "running",
    message: "AI Video Translation Backend"
  });
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "KhmerDub AI Backend"
  });
});

// Get available Kiri voices
app.get("/api/voices", async (req, res) => {
  try {
    if (!process.env.KIRI_API_KEY) {
      return res.status(500).json({
        status: "error",
        message: "Kiri API key is not configured"
      });
    }

    const response = await fetch(
      "https://api.kiritts.com/v1/voices",
      {
        headers: {
          Authorization: `Bearer ${process.env.KIRI_API_KEY}`
        },
        signal: AbortSignal.timeout(30000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        status: "error",
        message: data.detail || "Could not load voices"
      });
    }

    res.json({
      status: "success",
      voices: data
    });

  } catch (error) {
    console.error("Kiri voices error:", error.message);

    res.status(500).json({
      status: "error",
      message: "Could not connect to Kiri"
    });
  }
});

// Generate Khmer AI speech
app.post("/api/tts", async (req, res) => {
  try {
    const { text, voice, style } = req.body;

    if (!process.env.KIRI_API_KEY) {
      return res.status(500).json({
        status: "error",
        message: "Kiri API key is not configured"
      });
    }

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        status: "error",
        message: "Please enter text"
      });
    }

    if (text.length > 4096) {
      return res.status(400).json({
        status: "error",
        message: "Text must not exceed 4096 characters"
      });
    }

    const allowedVoices = [
      "Maly",
      "Nita",
      "Chanda",
      "Bora",
      "Arun"
    ];

    const selectedVoice = voice || "Maly";

    if (!allowedVoices.includes(selectedVoice)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid voice selection"
      });
    }

    const requestBody = {
      model: "kiritts",
      input: text.trim(),
      voice: selectedVoice,
      response_format: "mp3"
    };

    if (style && typeof style === "string") {
      requestBody.instructions = style.slice(0, 100);
    }

    const response = await fetch(
      "https://api.kiritts.com/v1/audio/speech",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.KIRI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(120000)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Kiri TTS error:", errorText);

      return res.status(response.status).json({
        status: "error",
        message: "Kiri speech generation failed",
        detail: errorText.slice(0, 500)
      });
    }

    const audioBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader(
      "Content-Disposition",
      'inline; filename="khmerdub-audio.mp3"'
    );

    res.send(audioBuffer);

  } catch (error) {
    console.error("TTS error:", error.message);

    res.status(500).json({
      status: "error",
      message: "Speech generation failed"
    });
  }
});

// Video upload test
app.post(
  "/api/upload",
  upload.single("video"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          status: "error",
          message: "Please upload a video"
        });
      }

      return res.json({
        status: "success",
        message: "Video received successfully",
        file: {
          name: path.basename(req.file.originalname),
          size: req.file.size,
          type: req.file.mimetype
        },
        next: "Supabase storage and AI processing will be connected next"
      });

    } catch (error) {
      console.error("Upload error:", error);

      res.status(500).json({
        status: "error",
        message: "Video upload failed"
      });
    }
  }
);

// Error handler
app.use((err, req, res, next) => {
  console.error(err.message);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      status: "error",
      message: "Video is too large or upload failed"
    });
  }

  res.status(400).json({
    status: "error",
    message: err.message || "Request failed"
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`KhmerDub AI running on port ${PORT}`);
});
