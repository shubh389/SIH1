const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const winston = require('winston');
const { ethers } = require('ethers');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Import contract ABIs
const TravelSafetyIdentityABI = require('../contracts/artifacts/contracts/TravelSafetyIdentity.sol/TravelSafetyIdentity.json');
const SmartTourismPlatformABI = require('../contracts/artifacts/contracts/SmartTourismPlatform.sol/SmartTourismPlatform.json');

// Import Hyperledger Fabric gateway
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');

class BlockchainAPI {
    constructor() {
        this.app = express();
        this.provider = new ethers.JsonRpcProvider(process.env.ETHEREUM_RPC_URL);
        this.wallet = new ethers.Wallet(process.env.PRIVATE_KEY, this.provider);
        
        // Contract instances
        this.identityContract = null;
        this.tourismContract = null;
        
        // Hyperledger Fabric
        this.fabricGateway = null;
        this.fabricNetwork = null;
        this.fabricContract = null;
        
        this.setupLogger();
        this.setupMiddleware();
        this.setupRoutes();
        this.initializeContracts();
        this.initializeFabric();
    }

    setupLogger() {
        this.logger = winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.json()
            ),
            transports: [
                new winston.transports.File({ filename: 'logs/blockchain-error.log', level: 'error' }),
                new winston.transports.File({ filename: 'logs/blockchain-combined.log' }),
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize(),
                        winston.format.simple()
                    )
                })
            ]
        });
    }

    setupMiddleware() {
        // Security middleware
        this.app.use(helmet());
        this.app.use(cors({
            origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:3001'],
            credentials: true
        }));

        // Rate limiting
        const limiter = rateLimit({
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 100, // limit each IP to 100 requests per windowMs
            message: 'Too many requests from this IP'
        });
        this.app.use(limiter);

        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true }));

        // Authentication middleware
        this.app.use('/api/v1/protected', this.authenticateToken);
    }

    authenticateToken(req, res, next) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            return res.status(401).json({ error: 'Access token required' });
        }

        jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
            if (err) {
                return res.status(403).json({ error: 'Invalid or expired token' });
            }
            req.user = user;
            next();
        });
    }

    async initializeContracts() {
        try {
            // Initialize Ethereum contracts
            const identityAddress = process.env.IDENTITY_CONTRACT_ADDRESS;
            const tourismAddress = process.env.TOURISM_CONTRACT_ADDRESS;

            if (identityAddress) {
                this.identityContract = new ethers.Contract(
                    identityAddress,
                    TravelSafetyIdentityABI.abi,
                    this.wallet
                );
                this.logger.info('TravelSafetyIdentity contract initialized');
            }

            if (tourismAddress) {
                this.tourismContract = new ethers.Contract(
                    tourismAddress,
                    SmartTourismPlatformABI.abi,
                    this.wallet
                );
                this.logger.info('SmartTourismPlatform contract initialized');
            }
        } catch (error) {
            this.logger.error('Failed to initialize Ethereum contracts:', error);
        }
    }

    async initializeFabric() {
        try {
            // Initialize Hyperledger Fabric connection
            const ccpPath = path.resolve(__dirname, '..', 'hyperledger-fabric', 'network-config', 'connection-profile.json');
            const walletPath = path.join(process.cwd(), 'wallet');

            const wallet = await Wallets.newFileSystemWallet(walletPath);
            this.fabricGateway = new Gateway();

            const connectionOptions = {
                wallet,
                identity: process.env.FABRIC_USER || 'user1',
                discovery: { enabled: true, asLocalhost: true }
            };

            await this.fabricGateway.connect(ccpPath, connectionOptions);
            this.fabricNetwork = await this.fabricGateway.getNetwork(process.env.FABRIC_CHANNEL || 'mychannel');
            this.fabricContract = this.fabricNetwork.getContract('tourist-identity-chaincode');

            this.logger.info('Hyperledger Fabric connection initialized');
        } catch (error) {
            this.logger.error('Failed to initialize Hyperledger Fabric:', error);
        }
    }

    setupRoutes() {
        // Health check
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                ethereum: this.identityContract ? 'connected' : 'disconnected',
                fabric: this.fabricContract ? 'connected' : 'disconnected'
            });
        });

        // Ethereum-based routes
        this.app.post('/api/v1/identity/create', this.createIdentity.bind(this));
        this.app.post('/api/v1/identity/verify/:id', this.verifyIdentity.bind(this));
        this.app.get('/api/v1/identity/:id', this.getIdentity.bind(this));
        this.app.post('/api/v1/identity/:id/itinerary', this.addItinerary.bind(this));
        this.app.post('/api/v1/safety-report', this.submitSafetyReport.bind(this));
        this.app.post('/api/v1/emergency-alert', this.raiseEmergencyAlert.bind(this));
        
        // Tourism platform routes
        this.app.post('/api/v1/provider/register', this.registerServiceProvider.bind(this));
        this.app.post('/api/v1/provider/verify/:id', this.verifyServiceProvider.bind(this));
        this.app.post('/api/v1/interaction/record', this.recordServiceInteraction.bind(this));
        this.app.post('/api/v1/checkin', this.recordCheckIn.bind(this));
        this.app.post('/api/v1/checkout/:id', this.recordCheckOut.bind(this));

        // Hyperledger Fabric routes
        this.app.post('/api/v1/fabric/identity/create', this.createFabricIdentity.bind(this));
        this.app.post('/api/v1/fabric/identity/verify/:id', this.verifyFabricIdentity.bind(this));
        this.app.get('/api/v1/fabric/identity/:id', this.queryFabricIdentity.bind(this));
        this.app.post('/api/v1/fabric/checkin', this.recordFabricCheckIn.bind(this));
        this.app.post('/api/v1/fabric/incident', this.recordFabricIncident.bind(this));
        this.app.post('/api/v1/fabric/efir/:incidentId', this.generateEFIR.bind(this));
        this.app.get('/api/v1/fabric/history/:identityId', this.getFabricHistory.bind(this));
        this.app.post('/api/v1/fabric/emergency/:identityId', this.fabricEmergencyAccess.bind(this));

        // Analytics and reporting
        this.app.get('/api/v1/analytics/statistics', this.getStatistics.bind(this));
        this.app.get('/api/v1/analytics/reports', this.getReports.bind(this));

        // Error handling
        this.app.use(this.errorHandler.bind(this));
    }

    // Ethereum Smart Contract Methods

    async createIdentity(req, res) {
        try {
            const { encryptedPersonalData, documentHash, linkedDocuments, emergencyContacts, expiresAt } = req.body;

            if (!this.identityContract) {
                return res.status(503).json({ error: 'Identity contract not available' });
            }

            const tx = await this.identityContract.createIdentity(
                encryptedPersonalData,
                documentHash,
                linkedDocuments,
                emergencyContacts,
                expiresAt
            );

            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.eventName === 'IdentityCreated');

            res.json({
                success: true,
                transactionHash: tx.hash,
                identityId: event?.args?.identityId?.toString(),
                blockNumber: receipt.blockNumber
            });

            this.logger.info(`Identity created: ${tx.hash}`);
        } catch (error) {
            this.logger.error('Create identity error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async verifyIdentity(req, res) {
        try {
            const { id } = req.params;
            const { kycLevel } = req.body;

            if (!this.identityContract) {
                return res.status(503).json({ error: 'Identity contract not available' });
            }

            const tx = await this.identityContract.verifyIdentity(id, kycLevel);
            const receipt = await tx.wait();

            res.json({
                success: true,
                transactionHash: tx.hash,
                blockNumber: receipt.blockNumber
            });

            this.logger.info(`Identity verified: ${id}, tx: ${tx.hash}`);
        } catch (error) {
            this.logger.error('Verify identity error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async getIdentity(req, res) {
        try {
            const { id } = req.params;

            if (!this.identityContract) {
                return res.status(503).json({ error: 'Identity contract not available' });
            }

            const identity = await this.identityContract.identities(id);
            
            res.json({
                success: true,
                identity: {
                    id: identity.id.toString(),
                    walletAddress: identity.walletAddress,
                    encryptedPersonalData: identity.encryptedPersonalData,
                    documentHash: identity.documentHash,
                    kycLevel: identity.kycLevel,
                    status: identity.status,
                    createdAt: identity.createdAt.toString(),
                    updatedAt: identity.updatedAt.toString(),
                    expiresAt: identity.expiresAt.toString(),
                    verifiedBy: identity.verifiedBy,
                    linkedDocuments: identity.linkedDocuments,
                    emergencyContacts: identity.emergencyContacts,
                    isActive: identity.isActive
                }
            });
        } catch (error) {
            this.logger.error('Get identity error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async submitSafetyReport(req, res) {
        try {
            const { incidentType, location, description, evidenceHash } = req.body;

            if (!this.identityContract) {
                return res.status(503).json({ error: 'Identity contract not available' });
            }

            const tx = await this.identityContract.submitSafetyReport(
                incidentType,
                location,
                description,
                evidenceHash
            );

            const receipt = await tx.wait();
            const event = receipt.logs.find(log => log.eventName === 'SafetyReportSubmitted');

            res.json({
                success: true,
                transactionHash: tx.hash,
                reportId: event?.args?.reportId?.toString(),
                blockNumber: receipt.blockNumber
            });

            this.logger.info(`Safety report submitted: ${tx.hash}`);
        } catch (error) {
            this.logger.error('Submit safety report error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    // Hyperledger Fabric Methods

    async createFabricIdentity(req, res) {
        try {
            const { identityId, personalData, kycData, emergencyContacts } = req.body;

            if (!this.fabricContract) {
                return res.status(503).json({ error: 'Fabric contract not available' });
            }

            const result = await this.fabricContract.submitTransaction(
                'CreateTouristIdentity',
                identityId,
                JSON.stringify(personalData),
                JSON.stringify(kycData),
                JSON.stringify(emergencyContacts)
            );

            res.json({
                success: true,
                result: JSON.parse(result.toString()),
                timestamp: new Date().toISOString()
            });

            this.logger.info(`Fabric identity created: ${identityId}`);
        } catch (error) {
            this.logger.error('Create fabric identity error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async queryFabricIdentity(req, res) {
        try {
            const { id } = req.params;

            if (!this.fabricContract) {
                return res.status(503).json({ error: 'Fabric contract not available' });
            }

            const result = await this.fabricContract.evaluateTransaction(
                'QueryTouristIdentity',
                id
            );

            res.json({
                success: true,
                identity: JSON.parse(result.toString()),
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            this.logger.error('Query fabric identity error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async recordFabricIncident(req, res) {
        try {
            const { incidentId, identityId, incidentType, location, description, evidenceHash } = req.body;

            if (!this.fabricContract) {
                return res.status(503).json({ error: 'Fabric contract not available' });
            }

            const result = await this.fabricContract.submitTransaction(
                'RecordSafetyIncident',
                incidentId,
                identityId,
                incidentType,
                location,
                description,
                evidenceHash
            );

            res.json({
                success: true,
                result: JSON.parse(result.toString()),
                timestamp: new Date().toISOString()
            });

            this.logger.info(`Fabric incident recorded: ${incidentId}`);
        } catch (error) {
            this.logger.error('Record fabric incident error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async generateEFIR(req, res) {
        try {
            const { incidentId } = req.params;
            const { firDetails } = req.body;

            if (!this.fabricContract) {
                return res.status(503).json({ error: 'Fabric contract not available' });
            }

            const result = await this.fabricContract.submitTransaction(
                'GenerateEFIR',
                incidentId,
                JSON.stringify(firDetails)
            );

            res.json({
                success: true,
                efir: JSON.parse(result.toString()),
                timestamp: new Date().toISOString()
            });

            this.logger.info(`E-FIR generated for incident: ${incidentId}`);
        } catch (error) {
            this.logger.error('Generate E-FIR error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async fabricEmergencyAccess(req, res) {
        try {
            const { identityId } = req.params;
            const { reason } = req.body;

            if (!this.fabricContract) {
                return res.status(503).json({ error: 'Fabric contract not available' });
            }

            const result = await this.fabricContract.submitTransaction(
                'EmergencyAccess',
                identityId,
                reason
            );

            res.json({
                success: true,
                data: JSON.parse(result.toString()),
                timestamp: new Date().toISOString()
            });

            this.logger.info(`Emergency access granted for: ${identityId}`);
        } catch (error) {
            this.logger.error('Fabric emergency access error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    async getStatistics(req, res) {
        try {
            const stats = {
                ethereum: {
                    totalIdentities: 0,
                    totalReports: 0,
                    totalAlerts: 0
                },
                fabric: {
                    totalTransactions: 0,
                    totalIncidents: 0,
                    totalEFIRs: 0
                }
            };

            if (this.identityContract) {
                stats.ethereum.totalIdentities = await this.identityContract.getTotalIdentities();
                stats.ethereum.totalReports = await this.identityContract.getTotalSafetyReports();
                stats.ethereum.totalAlerts = await this.identityContract.getTotalEmergencyAlerts();
            }

            res.json({
                success: true,
                statistics: stats,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            this.logger.error('Get statistics error:', error);
            res.status(500).json({ error: error.message });
        }
    }

    errorHandler(error, req, res, next) {
        this.logger.error('API Error:', error);

        if (error.code === 'NETWORK_ERROR') {
            return res.status(503).json({ error: 'Blockchain network unavailable' });
        }

        if (error.code === 'INSUFFICIENT_FUNDS') {
            return res.status(402).json({ error: 'Insufficient funds for transaction' });
        }

        res.status(500).json({ 
            error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
        });
    }

    start() {
        const port = process.env.PORT || 3002;
        this.app.listen(port, () => {
            this.logger.info(`🔗 Blockchain API server running on port ${port}`);
            this.logger.info(`📚 API Documentation: http://localhost:${port}/api/docs`);
        });
    }

    async shutdown() {
        if (this.fabricGateway) {
            await this.fabricGateway.disconnect();
        }
        this.logger.info('Blockchain service shut down gracefully');
    }
}

// Create and start the API server
const blockchainAPI = new BlockchainAPI();
blockchainAPI.start();

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT. Gracefully shutting down...');
    await blockchainAPI.shutdown();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\nReceived SIGTERM. Gracefully shutting down...');
    await blockchainAPI.shutdown();
    process.exit(0);
});

module.exports = BlockchainAPI;
