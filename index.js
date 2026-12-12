const inquirerModule = require('inquirer');
const inquirer = inquirerModule.default || inquirerModule;
const { spawn } = require('child_process');
const axios = require('axios');
const cache = require('./src/core/cache');
const deezerApi = require('./src/api/deezer');

const BACKEND_URL = 'http://localhost:5000';

class PlaylistManager {
    constructor() {
        this.queue = [];
        this.currentIndex = -1;
        this.isPlaying = false;
    }

    addToQueue(track) {
        this.queue.push(track);
        console.log(`Added to queue: ${track.title} - ${track.artist}`);
    }

    async playNext(region = 'PE') {
        if (this.currentIndex + 1 >= this.queue.length) {
            console.log('Reached end of playlist.');
            this.isPlaying = false;
            return;
        }

        this.currentIndex++;
        const track = this.queue[this.currentIndex];
        console.log(`\nNow playing [${this.currentIndex + 1}/${this.queue.length}]: ${track.title} by ${track.artist}`);
        
        try {
            await this.streamTrack(track.id, region, track.title, track.artist);
        } catch (error) {
            console.error(`Error playing track ${track.id}, skipping...`);
            await this.playNext(region);
        }
    }

    async streamTrack(trackId, region, title, artist) {
        const streamUrl = await cache.getTrack(trackId, () => deezerApi.getLosslessStream(trackId, region, title, artist));
        const player = spawn('ffplay', ['-nodisp', '-autoexit', streamUrl], {
            shell: true,
            stdio: 'ignore'
        });

        return new Promise((resolve) => {
            player.on('close', () => {
                console.log('Track finished.');
                resolve();
            });
        });
    }

    async startPlaylist(region = 'PE') {
        this.isPlaying = true;
        this.currentIndex = -1;
        while (this.isPlaying && this.currentIndex + 1 < this.queue.length) {
            await this.playNext(region);
        }
    }
}

const playlist = new PlaylistManager();

async function globalSearchAndAdd() {
    const { query } = await inquirer.prompt([
        { name: 'query', message: 'Search for a song (Global Search):', type: 'input' }
    ]);

    try {
        // Using the backend's unified search endpoint
        const response = await axios.get(`${BACKEND_URL}/api/v1/search?q=${encodeURIComponent(query)}`);
        const results = response.data.data || [];

        if (results.length === 0) {
            console.log('No results found.');
            return;
        }

        const choices = results.map((t, i) => ({
            name: `[${t.source || 'Deezer'}] ${t.title} - ${t.artist}`,
            value: t
        }));

        const { selectedTrack } = await inquirer.prompt([
            {
                type: 'select',
                name: 'selectedTrack',
                message: 'Select a track to add to queue:',
                choices: choices
            }
        ]);

        playlist.addToQueue(selectedTrack);
    } catch (error) {
        console.error('Backend connection error. Is the server running?');
    }
}

async function main() {
    while (true) {
        const { action } = await inquirer.prompt([
            {
                type: 'select',
                name: 'action',
                message: 'Nisha Tunez OG - HI-FI Client',
                choices: ['Search & Add to Queue', 'Play Queue', 'Clear Queue', 'Exit']
            }
        ]);

        if (action === 'Search & Add to Queue') {
            await globalSearchAndAdd();
        } else if (action === 'Play Queue') {
            if (playlist.queue.length === 0) {
                console.log('Queue is empty! Search for some songs first.');
                continue;
            }
            const { region } = await inquirer.prompt([
                {
                    type: 'select',
                    name: 'region',
                    message: 'Select region for ARL token:',
                    choices: ['PE', 'US']
                }
            ]);
            await playlist.startPlaylist(region);
        } else if (action === 'Clear Queue') {
            playlist.queue = [];
            console.log('Queue cleared.');
        } else {
            process.exit();
        }
    }
}

main();
