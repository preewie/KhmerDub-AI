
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
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024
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
        next: "AI processing will be connected next"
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
