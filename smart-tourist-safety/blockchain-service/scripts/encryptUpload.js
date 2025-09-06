const IPFS = require('ipfs-http-client');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

class IPFSEncryptionService {
    constructor() {
        // Initialize IPFS client (default: localhost:5001)
        this.ipfs = IPFS.create({
            host: process.env.IPFS_HOST || 'localhost',
            port: process.env.IPFS_PORT || 5001,
            protocol: process.env.IPFS_PROTOCOL || 'http'
        });
        
        // Encryption settings
        this.algorithm = 'aes-256-gcm';
        this.keyLength = 32; // 256 bits
        this.ivLength = 16;  // 128 bits
        this.tagLength = 16; // 128 bits
    }

    /**
     * Generate a random encryption key
     * @returns {Buffer} 32-byte encryption key
     */
    generateEncryptionKey() {
        return crypto.randomBytes(this.keyLength);
    }

    /**
     * Encrypt data using AES-256-GCM
     * @param {string|Buffer} data - Data to encrypt
     * @param {Buffer} key - Encryption key (32 bytes)
     * @returns {Object} Encrypted data with IV and auth tag
     */
    encryptData(data, key) {
        try {
            const iv = crypto.randomBytes(this.ivLength);
            const cipher = crypto.createCipher(this.algorithm, key);
            cipher.setAAD(Buffer.from('TravelSafetyApp', 'utf8'));

            let encrypted = cipher.update(data, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            
            const authTag = cipher.getAuthTag();

            return {
                encrypted,
                iv: iv.toString('hex'),
                authTag: authTag.toString('hex'),
                algorithm: this.algorithm
            };
        } catch (error) {
            throw new Error(`Encryption failed: ${error.message}`);
        }
    }

    /**
     * Decrypt data using AES-256-GCM
     * @param {Object} encryptedData - Encrypted data object
     * @param {Buffer} key - Decryption key
     * @returns {string} Decrypted data
     */
    decryptData(encryptedData, key) {
        try {
            const { encrypted, iv, authTag, algorithm } = encryptedData;
            
            const decipher = crypto.createDecipher(algorithm, key);
            decipher.setAAD(Buffer.from('TravelSafetyApp', 'utf8'));
            decipher.setAuthTag(Buffer.from(authTag, 'hex'));

            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            throw new Error(`Decryption failed: ${error.message}`);
        }
    }

    /**
     * Upload encrypted data to IPFS
     * @param {string|Object} data - Data to encrypt and upload
     * @param {Buffer} encryptionKey - Optional encryption key (generated if not provided)
     * @returns {Promise<Object>} Upload result with CID and encryption details
     */
    async encryptAndUpload(data, encryptionKey = null) {
        try {
            // Generate key if not provided
            const key = encryptionKey || this.generateEncryptionKey();
            
            // Convert data to string if it's an object
            const dataString = typeof data === 'object' ? JSON.stringify(data) : data.toString();
            
            // Encrypt the data
            const encryptedData = this.encryptData(dataString, key);
            
            // Create metadata object
            const uploadData = {
                encrypted: encryptedData,
                timestamp: new Date().toISOString(),
                version: '1.0',
                service: 'TravelSafetyApp'
            };

            // Upload to IPFS
            const { cid } = await this.ipfs.add(JSON.stringify(uploadData));
            
            console.log(`✅ Data encrypted and uploaded to IPFS: ${cid.toString()}`);
            
            return {
                cid: cid.toString(),
                encryptionKey: key.toString('hex'),
                uploadTimestamp: uploadData.timestamp,
                size: Buffer.byteLength(JSON.stringify(uploadData)),
                algorithm: this.algorithm
            };
        } catch (error) {
            console.error('❌ Upload failed:', error.message);
            throw new Error(`IPFS upload failed: ${error.message}`);
        }
    }

    /**
     * Download and decrypt data from IPFS
     * @param {string} cid - IPFS Content ID
     * @param {string} encryptionKey - Encryption key (hex string)
     * @returns {Promise<Object>} Decrypted data
     */
    async downloadAndDecrypt(cid, encryptionKey) {
        try {
            console.log(`🔍 Downloading from IPFS: ${cid}`);
            
            // Download from IPFS
            const chunks = [];
            for await (const chunk of this.ipfs.cat(cid)) {
                chunks.push(chunk);
            }
            const data = Buffer.concat(chunks).toString();
            
            // Parse downloaded data
            const uploadData = JSON.parse(data);
            
            if (!uploadData.encrypted) {
                throw new Error('Invalid encrypted data format');
            }
            
            // Decrypt the data
            const key = Buffer.from(encryptionKey, 'hex');
            const decryptedData = this.decryptData(uploadData.encrypted, key);
            
            console.log(`✅ Data downloaded and decrypted from IPFS`);
            
            return {
                data: decryptedData,
                metadata: {
                    timestamp: uploadData.timestamp,
                    version: uploadData.version,
                    service: uploadData.service
                }
            };
        } catch (error) {
            console.error('❌ Download/decrypt failed:', error.message);
            throw new Error(`IPFS download/decrypt failed: ${error.message}`);
        }
    }

    /**
     * Upload Digital ID data with encryption
     * @param {Object} digitalIdData - Digital ID information
     * @returns {Promise<Object>} Upload result
     */
    async uploadDigitalId(digitalIdData) {
        const requiredFields = ['walletAddress', 'fullName', 'nationality', 'passportNumber'];
        
        // Validate required fields
        for (const field of requiredFields) {
            if (!digitalIdData[field]) {
                throw new Error(`Missing required field: ${field}`);
            }
        }

        // Add metadata
        const didData = {
            ...digitalIdData,
            type: 'DIGITAL_ID',
            createdAt: new Date().toISOString(),
            version: '1.0'
        };

        return await this.encryptAndUpload(didData);
    }

    /**
     * Upload Safety Report with encryption
     * @param {Object} reportData - Safety report information
     * @returns {Promise<Object>} Upload result
     */
    async uploadSafetyReport(reportData) {
        const requiredFields = ['digitalId', 'category', 'location', 'description'];
        
        // Validate required fields
        for (const field of requiredFields) {
            if (!reportData[field]) {
                throw new Error(`Missing required field: ${field}`);
            }
        }

        // Add metadata and evidence
        const report = {
            ...reportData,
            type: 'SAFETY_REPORT',
            reportId: crypto.randomUUID(),
            submittedAt: new Date().toISOString(),
            status: 'pending',
            version: '1.0'
        };

        // Handle file uploads (photos, videos, documents)
        if (reportData.evidence && reportData.evidence.length > 0) {
            report.evidenceFiles = [];
            
            for (const file of reportData.evidence) {
                const evidenceResult = await this.uploadEvidence(file);
                report.evidenceFiles.push(evidenceResult);
            }
        }

        return await this.encryptAndUpload(report);
    }

    /**
     * Upload evidence files (images, videos, documents)
     * @param {Buffer|string} fileData - File data or path
     * @param {string} filename - Original filename
     * @param {string} mimeType - File MIME type
     * @returns {Promise<Object>} Evidence upload result
     */
    async uploadEvidence(fileData, filename, mimeType) {
        try {
            let data;
            
            if (typeof fileData === 'string') {
                // File path provided
                data = fs.readFileSync(fileData);
                filename = filename || path.basename(fileData);
            } else {
                // Buffer data provided
                data = fileData;
            }

            // Create evidence metadata
            const evidenceData = {
                filename: filename,
                mimeType: mimeType,
                size: data.length,
                uploadedAt: new Date().toISOString(),
                hash: crypto.createHash('sha256').update(data).digest('hex')
            };

            // Upload file directly to IPFS (without encryption for evidence)
            const { cid: fileCid } = await this.ipfs.add(data);
            
            // Upload metadata with encryption
            const { cid: metaCid, encryptionKey } = await this.encryptAndUpload(evidenceData);

            console.log(`📎 Evidence uploaded - File: ${fileCid.toString()}, Meta: ${metaCid.toString()}`);

            return {
                fileCid: fileCid.toString(),
                metadataCid: metaCid.toString(),
                encryptionKey,
                filename,
                size: data.length
            };
        } catch (error) {
            throw new Error(`Evidence upload failed: ${error.message}`);
        }
    }

    /**
     * Get IPFS node status
     * @returns {Promise<Object>} Node status information
     */
    async getNodeStatus() {
        try {
            const id = await this.ipfs.id();
            const version = await this.ipfs.version();
            
            return {
                nodeId: id.id,
                version: version.version,
                addresses: id.addresses,
                protocols: id.protocols,
                connected: true
            };
        } catch (error) {
            return {
                connected: false,
                error: error.message
            };
        }
    }

    /**
     * Pin CID to prevent garbage collection
     * @param {string} cid - IPFS Content ID to pin
     * @returns {Promise<boolean>} Success status
     */
    async pinContent(cid) {
        try {
            await this.ipfs.pin.add(cid);
            console.log(`📌 Pinned content: ${cid}`);
            return true;
        } catch (error) {
            console.error(`❌ Pin failed: ${error.message}`);
            return false;
        }
    }
}

// CLI Usage Examples
async function demonstrateUsage() {
    const ipfsService = new IPFSEncryptionService();

    try {
        console.log('\n🚀 IPFS Encryption Service Demo\n');

        // Check IPFS connection
        const status = await ipfsService.getNodeStatus();
        if (!status.connected) {
            throw new Error(`IPFS node not available: ${status.error}`);
        }
        console.log(`✅ Connected to IPFS node: ${status.nodeId.substring(0, 12)}...`);

        // Example 1: Upload Digital ID
        console.log('\n📋 Example 1: Digital ID Upload');
        const digitalIdData = {
            walletAddress: '0x742d35Cc6634C0532925a3b8D8AC27a8f43241F2',
            fullName: 'John Smith',
            nationality: 'US',
            passportNumber: 'A12345678',
            dateOfBirth: '1985-03-15',
            emergencyContact: '+1-555-0123'
        };

        const didResult = await ipfsService.uploadDigitalId(digitalIdData);
        console.log('Digital ID CID:', didResult.cid);

        // Example 2: Upload Safety Report
        console.log('\n🚨 Example 2: Safety Report Upload');
        const reportData = {
            digitalId: 1,
            category: 'theft',
            location: 'New Delhi, Connaught Place',
            description: 'Pickpocketing incident near metro station',
            severity: 'medium',
            witnesses: ['Tourist nearby', 'Shop owner'],
            policeReported: true,
            policeStationName: 'Connaught Place Police Station'
        };

        const reportResult = await ipfsService.uploadSafetyReport(reportData);
        console.log('Safety Report CID:', reportResult.cid);

        // Example 3: Download and decrypt
        console.log('\n🔄 Example 3: Download and Decrypt');
        const downloaded = await ipfsService.downloadAndDecrypt(
            didResult.cid, 
            didResult.encryptionKey
        );
        console.log('Downloaded data type:', JSON.parse(downloaded.data).type);

        // Pin important content
        await ipfsService.pinContent(didResult.cid);
        await ipfsService.pinContent(reportResult.cid);

        console.log('\n✅ Demo completed successfully!');

    } catch (error) {
        console.error('\n❌ Demo failed:', error.message);
    }
}

// Export for use as module
module.exports = IPFSEncryptionService;

// Run demo if called directly
if (require.main === module) {
    demonstrateUsage().catch(console.error);
}
