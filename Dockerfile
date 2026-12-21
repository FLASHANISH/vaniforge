FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend
COPY cli ./cli
COPY index.html manifest.webmanifest sw.js ./
COPY assets ./assets

EXPOSE 8000

# The backend serves the static web app at / and the API under /api.
CMD ["uvicorn", "main:app", "--app-dir", "backend", "--host", "0.0.0.0", "--port", "8000"]
