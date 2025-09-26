class YouTubeDownloader {
    constructor() {
        this.apiUrl = '/api/download';
        this.initEventListeners();
    }

    initEventListeners() {
        const urlInput = document.getElementById('urlInput');
        const typeSelect = document.getElementById('typeSelect');
        const qualitySelect = document.getElementById('qualitySelect');

        urlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.validateUrl();
            }
        });

        typeSelect.addEventListener('change', (e) => {
            this.toggleQualityOptions(e.target.value);
        });

        // Initial toggle
        this.toggleQualityOptions(typeSelect.value);
    }

    toggleQualityOptions(type) {
        const qualityGroup = document.getElementById('qualityGroup');
        if (type === 'mp3') {
            qualityGroup.style.display = 'none';
        } else {
            qualityGroup.style.display = 'block';
        }
    }

    async validateUrl() {
        const url = document.getElementById('urlInput').value.trim();
        const type = document.getElementById('typeSelect').value;
        const quality = type === 'mp3' ? 360 : document.getElementById('qualitySelect').value;

        if (!url) {
            this.showResult('error', 'Silakan masukkan URL YouTube');
            return;
        }

        const youtubeRegex = /^((?:https?:)?\/\/)?((?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/(?:watch\?v=)?(?:embed\/)?(?:v\/)?(?:shorts\/)?([a-zA-Z0-9_-]{11})/;
        
        if (!youtubeRegex.test(url)) {
            this.showResult('error', 'URL YouTube tidak valid');
            return;
        }

        await this.downloadVideo(url, type, parseInt(quality));
    }

    async downloadVideo(url, type, quality) {
        this.setLoading(true);

        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    url: url,
                    type: type,
                    quality: quality
                })
            });

            const data = await response.json();

            if (response.ok) {
                if (data.downloadUrl) {
                    this.showResult('success', data);
                } else {
                    this.showResult('error', data.error || 'Download URL tidak ditemukan');
                }
            } else {
                this.showResult('error', data.error || 'Terjadi kesalahan');
            }
        } catch (error) {
            this.showResult('error', 'Koneksi gagal. Silakan coba lagi.');
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(loading) {
        const btn = document.getElementById('downloadBtn');
        const btnText = document.getElementById('btnText');
        const spinner = document.getElementById('loadingSpinner');

        btn.disabled = loading;
        if (loading) {
            btnText.textContent = 'Memproses...';
            spinner.classList.add('show');
        } else {
            btnText.textContent = 'Download';
            spinner.classList.remove('show');
        }
    }

    showResult(type, data) {
        const resultContainer = document.getElementById('result');
        resultContainer.className = 'result-container show';

        if (type === 'success') {
            resultContainer.classList.add('result-success');
            resultContainer.innerHTML = `
                <h3>✅ Download Siap!</h3>
                <p><strong>Judul:</strong> ${data.title || 'Tidak diketahui'}</p>
                <p><strong>Durasi:</strong> ${data.duration || 'Tidak diketahui'}</p>
                <p><strong>Kualitas:</strong> ${data.quality || 'Default'}</p>
                <a href="${data.downloadUrl}" class="download-link" download>
                    📥 Download ${data.type === 'mp3' ? 'Audio' : 'Video'}
                </a>
            `;
        } else {
            resultContainer.classList.add('result-error');
            resultContainer.innerHTML = `
                <h3>❌ Gagal</h3>
                <p class="error-message">${data}</p>
                <button onclick="this.parentElement.classList.remove('show')" 
                        style="margin-top: 10px; padding: 5px 10px; background: var(--error-color); color: white; border: none; border-radius: 3px; cursor: pointer;">
                    Tutup
                </button>
            `;
        }
    }
}

// Initialize the downloader
const downloader = new YouTubeDownloader();

// Global function for HTML onclick
function validateUrl() {
    downloader.validateUrl();
}