        // Elementos del DOM
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const fileList = document.getElementById('fileList');
        const formatSelect = document.getElementById('formatSelect');
        const convertBtn = document.getElementById('convertBtn');
        const progressBar = document.getElementById('progressBar');
        const statusText = document.getElementById('status');

        // Variables globales
        let files = [];
        let ffmpeg = null;
        let isFFmpegLoaded = false;

        // Cargar FFmpeg (solo cuando se necesite para videos)
        async function loadFFmpeg() {
            if (ffmpeg) return;
            
            statusText.innerHTML = '<span class="loading"></span> Cargando convertor de video...';
            
            const { createFFmpeg } = FFmpeg;
            ffmpeg = createFFmpeg({ log: true });
            await ffmpeg.load();
            isFFmpegLoaded = true;
            
            statusText.textContent = 'Convertor de video listo!';
        }

        // Manejar arrastrar y soltar
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#3498db';
            uploadArea.style.background = '#f8f9fa';
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = '#95a5a6';
            uploadArea.style.background = 'white';
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#95a5a6';
            uploadArea.style.background = 'white';
            
            if (e.dataTransfer.files.length) {
                handleFiles(e.dataTransfer.files);
            }
        });

        // Manejar selección de archivos
        uploadArea.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length) {
                handleFiles(fileInput.files);
            }
        });

        // Procesar archivos seleccionados
        function handleFiles(newFiles) {
            files = Array.from(newFiles);
            updateFileList();
            
            // Verificar si hay videos (para precargar FFmpeg)
            const hasVideos = files.some(file => file.type.startsWith('video/'));
            if (hasVideos) {
                loadFFmpeg();
            }
            
            convertBtn.disabled = files.length === 0 || formatSelect.value === '';
        }

        // Actualizar lista de archivos
        function updateFileList() {
            fileList.innerHTML = '';
            
            if (files.length === 0) {
                statusText.textContent = 'Esperando archivos...';
                return;
            }
            
            files.forEach((file, index) => {
                const fileItem = document.createElement('div');
                fileItem.className = 'file-item';
                
                const fileType = file.type.startsWith('image/') ? 'Imagen' : 
                               file.type.startsWith('video/') ? 'Video' : 'Archivo';
                
                fileItem.innerHTML = `
                    <div>
                        <strong>${file.name}</strong>
                        <div style="font-size: 0.8em; color: #7f8c8d;">${fileType} • ${formatFileSize(file.size)}</div>
                    </div>
                    <button class="remove-btn" data-index="${index}" style="background: #e74c3c; padding: 5px 10px; font-size: 0.8em;">Eliminar</button>
                `;
                
                fileList.appendChild(fileItem);
            });
            
            // Agregar event listeners para botones de eliminar
            document.querySelectorAll('.remove-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const index = parseInt(e.target.getAttribute('data-index'));
                    files.splice(index, 1);
                    updateFileList();
                    convertBtn.disabled = files.length === 0 || formatSelect.value === '';
                });
            });
            
            statusText.textContent = `${files.length} archivo(s) listos para convertir`;
        }

        // Formatear tamaño de archivo
        function formatFileSize(bytes) {
            if (bytes === 0) return '0 Bytes';
            const k = 1024;
            const sizes = ['Bytes', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
        }

        // Habilitar botón cuando se selecciona un formato
        formatSelect.addEventListener('change', () => {
            convertBtn.disabled = files.length === 0 || formatSelect.value === '';
        });

        // Convertir archivos
        convertBtn.addEventListener('click', async () => {
            if (files.length === 0 || !formatSelect.value) return;
            
            const format = formatSelect.value;
            const isImageConversion = ['jpg', 'png', 'webp'].includes(format);
            
            try {
                convertBtn.disabled = true;
                progressBar.style.width = '0%';
                statusText.textContent = 'Preparando conversión...';
                
                // Procesar cada archivo secuencialmente
                for (let i = 0; i < files.length; i++) {
                    const file = files[i];
                    const isImage = file.type.startsWith('image/');
                    const isVideo = file.type.startsWith('video/');
                    
                    // Actualizar progreso
                    const progress = (i / files.length) * 100;
                    progressBar.style.width = `${progress}%`;
                    statusText.textContent = `Procesando ${i+1} de ${files.length}: ${file.name}`;
                    
                    if (isImage && isImageConversion) {
                        await convertImage(file, format);
                    } else if (isVideo && !isImageConversion) {
                        await convertVideo(file, format);
                    } else {
                        console.warn(`Formato no compatible para ${file.name}`);
                        continue;
                    }
                }
                
                progressBar.style.width = '100%';
                statusText.textContent = '¡Conversión completada!';
            } catch (error) {
                console.error('Error durante la conversión:', error);
                statusText.textContent = `Error: ${error.message}`;
                progressBar.style.width = '0%';
            } finally {
                convertBtn.disabled = false;
            }
        });

        // Convertir imagen (usando Canvas API)
        async function convertImage(file, targetFormat) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                
                reader.onload = function(e) {
                    const img = new Image();
                    img.onload = function() {
                        const canvas = document.createElement('canvas');
                        canvas.width = img.width;
                        canvas.height = img.height;
                        
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0);
                        
                        canvas.toBlob((blob) => {
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${file.name.split('.')[0]}.${targetFormat}`;
                            a.click();
                            URL.revokeObjectURL(url);
                            resolve();
                        }, `image/${targetFormat}`, 0.9);
                    };
                    
                    img.onerror = reject;
                    img.src = e.target.result;
                };
                
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        // Convertir video (usando ffmpeg.wasm)
        async function convertVideo(file, targetFormat) {
            if (!isFFmpegLoaded) {
                await loadFFmpeg();
            }
            
            statusText.innerHTML = `<span class="loading"></span> Convirtiendo video (esto puede tomar unos minutos)...`;
            
            // Leer el archivo de video
            const data = await readFileAsArrayBuffer(file);
            ffmpeg.FS('writeFile', 'input', new Uint8Array(data));
            
            // Ejecutar FFmpeg
            let outputFile = `output.${targetFormat}`;
            await ffmpeg.run('-i', 'input', '-c:v', 'libx264', '-preset', 'fast', outputFile);
            
            // Obtener el resultado
            const result = ffmpeg.FS('readFile', outputFile);
            const blob = new Blob([result.buffer], { type: `video/${targetFormat}` });
            const url = URL.createObjectURL(blob);
            
            // Descargar
            const a = document.createElement('a');
            a.href = url;
            a.download = `${file.name.split('.')[0]}.${targetFormat}`;
            a.click();
            URL.revokeObjectURL(url);
            
            // Limpiar
            ffmpeg.FS('unlink', 'input');
            ffmpeg.FS('unlink', outputFile);
        }

        // Helper para leer archivos como ArrayBuffer
        function readFileAsArrayBuffer(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsArrayBuffer(file);
            });
        }