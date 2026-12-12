const fs = require('fs');
const path = require('path');

class AuthManager {
    constructor() {
        this.configPath = path.join(__dirname, '../../config/config.json');
    }

    getArl(region = 'PE') {
        const config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        const regionData = config.arls.find(r => r.region === region) || config.arls[0];
        // Cycle through tokens or pick a random one to distribute load
        const tokenIndex = Math.floor(Math.random() * regionData.tokens.length);
        return regionData.tokens[tokenIndex];
    }

    setArl(arl) {
        const config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        config.arl = arl;
        fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
    }
}

module.exports = new AuthManager();
