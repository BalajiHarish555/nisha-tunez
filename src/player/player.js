const { spawn } = require('child_process');
const cache = require('../core/cache');

class AudioPlayer {
    constructor() {
        this.queue = [];
        this.currentProcess = null;
    }

    addToQueue(track) {
        this.queue.push(track);
        console.log(`Added to queue: ${track.title} - ${track.artist}`);
    }

    async playFlac(source) {
        if (this.currentProcess) {
            this.currentProcess.kill();
        }

        console.log(`Playing High-Fidelity audio...`);
        
        this.currentProcess = spawn('ffplay', ['-nodisp', '-autoexit', source], {
            shell: true,
            stdio: 'ignore'
        });

        this.currentProcess.on('close', () => {
            console.log('Playback finished.');
            this.currentProcess = null;
        });
    }

    async playNext(api, region = 'PE') {
        if (this.queue.length === 0) {
            console.log('Queue empty.');
            return;
        }
        const track = this.queue.shift();
        console.log(`Now playing (Lossless Hi-Fi): ${track.title} by ${track.artist}`);
        try {
            const source = await cache.getTrack(track.id, () => api.getLosslessStream(track.id, region, track.title, track.artist));
            await this.playFlac(source);
        } catch (e) {
            console.error('Playback failed:', e.message);
        }
    }

    async setupPlayer(trackId, api, region = 'PE', title = '', artist = '') {
        try {
            const source = await cache.getTrack(trackId, () => api.getLosslessStream(trackId, region, title, artist));
            await this.playFlac(source);
        } catch (e) {
            console.error('Playback failed:', e.message);
        }
    }
}

module.exports = new AudioPlayer();
