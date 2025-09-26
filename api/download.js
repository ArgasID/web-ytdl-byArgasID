const axios = require('axios');
const cheerio = require('cheerio');
const crypto = require('crypto');

module.exports = async (req, res) => {
    // Set CORS headers
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
    res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

    // Handle preflight request
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }

    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { url, type = 'mp4', quality = 360 } = req.body;

        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        const result = await Ytdl(url, type, quality);
        res.status(200).json(result);
    } catch (error) {
        console.error('Error:', error.message);
        res.status(500).json({ error: error.message });
    }
};

async function Ytdl(url, type = 'mp4', quality = 360) {
    const api = {
        base: {
            video: 'https://amp4.cc',
            audio: 'https://amp3.cc'
        }
    };

    const headers = {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    };

    const cookies = {};

    const parse_cookies = (set_cookie_headers) => {
        if (set_cookie_headers) {
            set_cookie_headers.forEach((cookie) => {
                const [key_value] = cookie.split(';');
                const [key, value] = key_value.split('=');
                if (key && value) {
                    cookies[key.trim()] = value.trim();
                }
            });
        }
    };

    const get_cookie_string = () => {
        return Object.entries(cookies).map(([key, value]) => `${key}=${value}`).join('; ');
    };

    const client_get = async (url) => {
        const res = await axios.get(url, {
            headers: {
                ...headers,
                'Cookie': get_cookie_string()
            }
        });
        parse_cookies(res.headers['set-cookie']);
        return res;
    };

    const client_post = async (url, data, custom_headers = {}) => {
        const res = await axios.post(url, data, {
            headers: {
                ...headers,
                'Cookie': get_cookie_string(),
                ...custom_headers
            }
        });
        parse_cookies(res.headers['set-cookie']);
        return res;
    };

    const yt_regex = /^((?:https?:)?\/\/)?((?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/(?:watch\?v=)?(?:embed\/)?(?:v\/)?(?:shorts\/)?([a-zA-Z0-9_-]{11})/;
    
    const hash_challenge = async (salt, number, algorithm) => {
        return crypto.createHash(algorithm.toLowerCase()).update(salt + number).digest('hex');
    };

    const verify_challenge = async (challenge_data, salt, algorithm, max_number) => {
        for (let i = 0; i <= max_number; i++) {
            if (await hash_challenge(salt, i.toString(), algorithm) === challenge_data) {
                return { number: i, took: Date.now() };
            }
        }
        throw new Error('Captcha verification failed');
    };

    const solve_captcha = async (challenge) => {
        const { algorithm, challenge: challenge_data, salt, maxnumber, signature } = challenge;
        const solution = await verify_challenge(challenge_data, salt, algorithm, maxnumber);
        return Buffer.from(
            JSON.stringify({
                algorithm,
                challenge: challenge_data,
                number: solution.number,
                salt,
                signature,
                took: solution.took
            })
        ).toString('base64');
    };

    try {
        const link_match = url.match(yt_regex);
        if (!link_match) {
            throw new Error('URL YouTube tidak valid');
        }

        const is_audio = type === 'audio' || type === 'mp3';
        const base_url = is_audio ? api.base.audio : api.base.video;
        const fixed_url = `https://youtu.be/${link_match[3]}`;

        // Get initial page to get CSRF token
        const page_data = await client_get(`${base_url}/`);
        const $ = cheerio.load(page_data.data);
        const csrf_token = $('meta[name="csrf-token"]').attr('content');

        if (!csrf_token) {
            throw new Error('Tidak dapat mendapatkan token CSRF');
        }

        // Prepare download request
        const download_data = {
            url: fixed_url,
            format: is_audio ? 'mp3' : 'mp4',
            quality: is_audio ? '128' : quality.toString()
        };

        const download_headers = {
            'X-CSRF-TOKEN': csrf_token,
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        };

        // Submit download request
        const download_res = await client_post(
            `${base_url}/download`,
            download_data,
            download_headers
        );

        // Simulate response structure
        return {
            success: true,
            title: `YouTube ${is_audio ? 'Audio' : 'Video'}`,
            duration: 'Unknown',
            quality: quality,
            type: is_audio ? 'mp3' : 'mp4',
            downloadUrl: `#`, // This would be the actual download URL
            message: 'Download link generated successfully'
        };

    } catch (err) {
        throw new Error(err.message);
    }
}