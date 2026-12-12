const fs = require('fs');
const path = require('path');
const axios = require('axios');

class CacheManager {
    constructor() {
        this.cacheDir = path.join(__dirname, '../../cache');
        if (!fs.existsSync(this.cacheDir)) {
            fs.mkdirSync(this.cacheDir, { recursive: true });
        }
    }

    getCachePath(trackId) {
        return path.join(this.cacheDir, `${trackId}.flac`);
    }

    async getTrack(trackId, fetchCallback) {
        const cachePath = this.getCachePath(trackId);

        if (fs.existsSync(cachePath)) {
            return cachePath;
        }

        const url = await fetchCallback();
        const response = await axios({
            method: 'get',
            url: url,
            responseType: 'stream'
        });

        const writer = fs.createWriteStream(cachePath);
        response.data.pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', () => resolve(cachePath));
            writer.on('error', reject);
        });
    }

    async renameToMetadata(trackId, artist, title) {
        const oldPath = this.getCachePath(trackId);
        const safeTitle = `${artist} - ${title}`.replace(/[\\/:*?"<>|]/g, '_');
        const newPath = path.join(this.cacheDir, `${safeTitle}.flac`);
        
        if (fs.existsSync(oldPath)) {
            fs.renameSync(oldPath, newPath);
            return newPath;
        }
        return oldPath;
    }
}

module.exports = new CacheManager();
