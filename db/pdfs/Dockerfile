FROM python:3.12-slim
RUN pip install --no-cache-dir "psycopg[binary]==3.*" "boto3==1.*"
WORKDIR /app
COPY generar_pdfs.py .
CMD ["python", "generar_pdfs.py"]
