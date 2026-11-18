# Use Python 3.11 slim image
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies needed for OpenCV and MySQL
RUN apt-get update && apt-get install -y \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    gcc \
    g++ \
    wget \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for better caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Install InsightFace (Linux version)
RUN pip install --no-cache-dir insightface==0.7.3 \
 && pip uninstall -y opencv-python opencv-python-headless opencv-contrib-python \
 && pip install --no-cache-dir --no-deps opencv-python-headless==4.10.0.84 \
 && pip install --no-cache-dir "numpy==1.26.4" "onnx==1.16.2" \
 && pip uninstall -y ml_dtypes \
 && pip check

# Pre-download InsightFace models to avoid download on startup
RUN python -c "import insightface; app = insightface.app.FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider']); app.prepare(ctx_id=0)"

# Copy application code
COPY . .

# Create uploads directory
RUN mkdir -p uploads

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:5000/api/health || exit 1

# Run the application
CMD ["python", "app.py"]
