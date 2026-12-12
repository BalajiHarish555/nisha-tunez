const auth = require('../core/auth');
const axios = require('axios');

class DeezerAPI {
    async searchTracks(query) {
        try {
            const response = await axios.get(`https://api.deezer.com/search?q=${encodeURIComponent(query)}`, {
                headers: { 'Cookie': `arl=${auth.getArl()}` }
            });
            return response.data.data.map(track => ({
                id: track.id,
                title: track.title,
                artist: track.artist.name,
                album: track.album.title
            }));
        } catch (error) {
            console.error('Error searching tracks:', error);
            throw error;
        }
    }

    async getLosslessStream(trackId, region = 'PE', title = '', artist = '') {
        const BACKEND_URL = 'http://localhost:5000';
        try {
            const response = await axios.get(`${BACKEND_URL}/api/v1/tracks/stream/${trackId}`, {
                params: { title, artist, quality: 'best' }
            });
            if (response.data && response.data.streamUrl) {
                let streamUrl = response.data.streamUrl;
                if (streamUrl.startsWith('/')) {
                    streamUrl = `${BACKEND_URL}${streamUrl}`;
                }
                return streamUrl;
            }
        } catch (error) {
            console.warn('Backend tracks stream failed, falling back to Deezer Hi-Fi stream proxy:', error.message);
        }

        try {
            return `${BACKEND_URL}/api/v1/deezer/stream/${trackId}`;
        } catch (error) {
            console.error('Error fetching lossless stream:', error);
            throw error;
        }
    }
}

module.exports = new DeezerAPI();
