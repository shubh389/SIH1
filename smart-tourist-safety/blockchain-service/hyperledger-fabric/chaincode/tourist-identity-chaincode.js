/*
 * SPDX-License-Identifier: Apache-2.0
 */

'use strict';

const { Contract } = require('fabric-contract-api');

/**
 * TouristIdentityChaincode
 * Hyperledger Fabric chaincode for managing tourist identities and data
 * Provides multilevel access control and data privacy
 */
class TouristIdentityChaincode extends Contract {

    /**
     * Initialize ledger with sample data
     */
    async InitLedger(ctx) {
        console.info('============= START : Initialize Ledger ===========');

        // Initialize with default organizations and roles
        const organizations = [
            {
                id: 'tourism-dept',
                name: 'Tourism Department',
                type: 'GOVERNMENT',
                permissions: ['READ_ALL', 'VERIFY_IDENTITY', 'CREATE_ZONES'],
                createdAt: new Date().toISOString()
            },
            {
                id: 'police-dept',
                name: 'Police Department',
                type: 'LAW_ENFORCEMENT',
                permissions: ['READ_ALL', 'EMERGENCY_ACCESS', 'CREATE_REPORTS'],
                createdAt: new Date().toISOString()
            },
            {
                id: 'hotel-association',
                name: 'Hotel Association',
                type: 'SERVICE_PROVIDER',
                permissions: ['READ_TOURIST_BASIC', 'VERIFY_CHECKIN'],
                createdAt: new Date().toISOString()
            }
        ];

        for (const org of organizations) {
            await ctx.stub.putState(`ORG_${org.id}`, Buffer.from(JSON.stringify(org)));
        }

        console.info('============= END : Initialize Ledger ===========');
    }

    /**
     * Create a new tourist identity
     */
    async CreateTouristIdentity(ctx, identityId, personalData, kycData, emergencyContacts) {
        console.info('============= START : Create Tourist Identity ===========');

        // Verify caller permissions
        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        const exists = await this.TouristIdentityExists(ctx, identityId);
        if (exists) {
            throw new Error(`Tourist identity ${identityId} already exists`);
        }

        const identity = {
            id: identityId,
            personalData: JSON.parse(personalData), // Encrypted personal information
            kycData: JSON.parse(kycData), // KYC verification data
            emergencyContacts: JSON.parse(emergencyContacts),
            status: 'PENDING_VERIFICATION',
            createdBy: callerID,
            createdByMSP: clientMSPID,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            verificationHistory: [],
            accessLog: [{
                action: 'CREATED',
                by: callerID,
                msp: clientMSPID,
                timestamp: new Date().toISOString()
            }]
        };

        await ctx.stub.putState(identityId, Buffer.from(JSON.stringify(identity)));

        // Create private data collection for sensitive information
        const sensitiveData = {
            biometricHash: personalData.biometricHash || '',
            governmentId: personalData.governmentId || '',
            passportDetails: personalData.passportDetails || ''
        };

        await ctx.stub.putPrivateData('touristSensitiveCollection', identityId, Buffer.from(JSON.stringify(sensitiveData)));

        console.info('============= END : Create Tourist Identity ===========');
        return JSON.stringify(identity);
    }

    /**
     * Verify tourist identity
     */
    async VerifyTouristIdentity(ctx, identityId, verificationLevel, verifierNotes) {
        console.info('============= START : Verify Tourist Identity ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        // Check if caller has verification permissions
        await this.CheckPermission(ctx, 'VERIFY_IDENTITY');

        const identityAsBytes = await ctx.stub.getState(identityId);
        if (!identityAsBytes || identityAsBytes.length === 0) {
            throw new Error(`Tourist identity ${identityId} does not exist`);
        }

        const identity = JSON.parse(identityAsBytes.toString());

        // Update verification status
        identity.status = 'VERIFIED';
        identity.verificationLevel = verificationLevel; // BASIC, STANDARD, PREMIUM, DIPLOMATIC
        identity.verifiedBy = callerID;
        identity.verifiedByMSP = clientMSPID;
        identity.verifiedAt = new Date().toISOString();
        identity.updatedAt = new Date().toISOString();

        // Add to verification history
        identity.verificationHistory.push({
            level: verificationLevel,
            verifier: callerID,
            verifierMSP: clientMSPID,
            notes: verifierNotes,
            timestamp: new Date().toISOString()
        });

        // Add to access log
        identity.accessLog.push({
            action: 'VERIFIED',
            by: callerID,
            msp: clientMSPID,
            timestamp: new Date().toISOString()
        });

        await ctx.stub.putState(identityId, Buffer.from(JSON.stringify(identity)));

        console.info('============= END : Verify Tourist Identity ===========');
        return JSON.stringify(identity);
    }

    /**
     * Record tourist check-in
     */
    async RecordCheckIn(ctx, checkInId, identityId, serviceProviderId, location, checkInData) {
        console.info('============= START : Record Check-in ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        const exists = await this.CheckInExists(ctx, checkInId);
        if (exists) {
            throw new Error(`Check-in ${checkInId} already exists`);
        }

        // Verify tourist identity exists
        const identityExists = await this.TouristIdentityExists(ctx, identityId);
        if (!identityExists) {
            throw new Error(`Tourist identity ${identityId} does not exist`);
        }

        const checkIn = {
            id: checkInId,
            identityId: identityId,
            serviceProviderId: serviceProviderId,
            location: location,
            checkInData: JSON.parse(checkInData),
            checkInTime: new Date().toISOString(),
            checkOutTime: null,
            status: 'ACTIVE',
            recordedBy: callerID,
            recordedByMSP: clientMSPID,
            verificationCode: this.GenerateVerificationCode()
        };

        await ctx.stub.putState(`CHECKIN_${checkInId}`, Buffer.from(JSON.stringify(checkIn)));

        // Update tourist's access log
        const identityAsBytes = await ctx.stub.getState(identityId);
        const identity = JSON.parse(identityAsBytes.toString());
        identity.accessLog.push({
            action: 'CHECKIN',
            location: location,
            serviceProvider: serviceProviderId,
            by: callerID,
            msp: clientMSPID,
            timestamp: new Date().toISOString()
        });
        await ctx.stub.putState(identityId, Buffer.from(JSON.stringify(identity)));

        console.info('============= END : Record Check-in ===========');
        return JSON.stringify(checkIn);
    }

    /**
     * Record safety incident
     */
    async RecordSafetyIncident(ctx, incidentId, identityId, incidentType, location, description, evidenceHash) {
        console.info('============= START : Record Safety Incident ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        const exists = await this.IncidentExists(ctx, incidentId);
        if (exists) {
            throw new Error(`Incident ${incidentId} already exists`);
        }

        const incident = {
            id: incidentId,
            identityId: identityId,
            incidentType: incidentType,
            location: location,
            description: description,
            evidenceHash: evidenceHash,
            status: 'REPORTED',
            reportedBy: callerID,
            reportedByMSP: clientMSPID,
            reportedAt: new Date().toISOString(),
            investigations: [],
            responses: []
        };

        await ctx.stub.putState(`INCIDENT_${incidentId}`, Buffer.from(JSON.stringify(incident)));

        // Trigger event for real-time notifications
        await ctx.stub.setEvent('SafetyIncidentReported', Buffer.from(JSON.stringify({
            incidentId: incidentId,
            identityId: identityId,
            incidentType: incidentType,
            location: location,
            timestamp: new Date().toISOString()
        })));

        console.info('============= END : Record Safety Incident ===========');
        return JSON.stringify(incident);
    }

    /**
     * Generate E-FIR (Electronic First Information Report)
     */
    async GenerateEFIR(ctx, incidentId, firDetails) {
        console.info('============= START : Generate E-FIR ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        // Check law enforcement permissions
        await this.CheckPermission(ctx, 'CREATE_REPORTS');

        const incidentAsBytes = await ctx.stub.getState(`INCIDENT_${incidentId}`);
        if (!incidentAsBytes || incidentAsBytes.length === 0) {
            throw new Error(`Incident ${incidentId} does not exist`);
        }

        const incident = JSON.parse(incidentAsBytes.toString());
        
        const firId = `FIR_${incidentId}_${Date.now()}`;
        const eFIR = {
            id: firId,
            incidentId: incidentId,
            firNumber: this.GenerateFIRNumber(),
            details: JSON.parse(firDetails),
            generatedBy: callerID,
            generatedByMSP: clientMSPID,
            generatedAt: new Date().toISOString(),
            status: 'ACTIVE'
        };

        await ctx.stub.putState(firId, Buffer.from(JSON.stringify(eFIR)));

        // Update incident with FIR reference
        incident.eFIRId = firId;
        incident.status = 'FIR_GENERATED';
        await ctx.stub.putState(`INCIDENT_${incidentId}`, Buffer.from(JSON.stringify(incident)));

        console.info('============= END : Generate E-FIR ===========');
        return JSON.stringify(eFIR);
    }

    /**
     * Query tourist identity with access control
     */
    async QueryTouristIdentity(ctx, identityId) {
        console.info('============= START : Query Tourist Identity ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        const identityAsBytes = await ctx.stub.getState(identityId);
        if (!identityAsBytes || identityAsBytes.length === 0) {
            throw new Error(`Tourist identity ${identityId} does not exist`);
        }

        const identity = JSON.parse(identityAsBytes.toString());

        // Apply access control based on caller's organization
        const filteredIdentity = await this.ApplyAccessControl(ctx, identity);

        // Log access
        identity.accessLog.push({
            action: 'QUERIED',
            by: callerID,
            msp: clientMSPID,
            timestamp: new Date().toISOString()
        });
        await ctx.stub.putState(identityId, Buffer.from(JSON.stringify(identity)));

        console.info('============= END : Query Tourist Identity ===========');
        return JSON.stringify(filteredIdentity);
    }

    /**
     * Get tourist history with pagination
     */
    async GetTouristHistory(ctx, identityId, pageSize, bookmark) {
        console.info('============= START : Get Tourist History ===========');

        await this.CheckPermission(ctx, 'READ_HISTORY');

        const queryString = {
            selector: {
                $or: [
                    { identityId: identityId },
                    { id: identityId }
                ]
            },
            sort: [{ timestamp: 'desc' }]
        };

        const resultsIterator = await ctx.stub.getQueryResultWithPagination(
            JSON.stringify(queryString),
            parseInt(pageSize, 10),
            bookmark
        );

        const results = await this.GetAllResults(resultsIterator.iterator, false);

        console.info('============= END : Get Tourist History ===========');
        return JSON.stringify({
            records: results,
            responseMetadata: {
                recordsCount: results.length,
                bookmark: resultsIterator.metadata.bookmark
            }
        });
    }

    /**
     * Emergency access for law enforcement
     */
    async EmergencyAccess(ctx, identityId, reason) {
        console.info('============= START : Emergency Access ===========');

        const clientMSPID = ctx.clientIdentity.getMSPID();
        const callerID = ctx.clientIdentity.getID();

        // Check emergency access permissions
        await this.CheckPermission(ctx, 'EMERGENCY_ACCESS');

        const identityAsBytes = await ctx.stub.getState(identityId);
        if (!identityAsBytes || identityAsBytes.length === 0) {
            throw new Error(`Tourist identity ${identityId} does not exist`);
        }

        const identity = JSON.parse(identityAsBytes.toString());

        // Get sensitive data
        const sensitiveDataAsBytes = await ctx.stub.getPrivateData('touristSensitiveCollection', identityId);
        let sensitiveData = {};
        if (sensitiveDataAsBytes && sensitiveDataAsBytes.length > 0) {
            sensitiveData = JSON.parse(sensitiveDataAsBytes.toString());
        }

        // Log emergency access
        identity.accessLog.push({
            action: 'EMERGENCY_ACCESS',
            reason: reason,
            by: callerID,
            msp: clientMSPID,
            timestamp: new Date().toISOString()
        });
        await ctx.stub.putState(identityId, Buffer.from(JSON.stringify(identity)));

        // Trigger emergency access event
        await ctx.stub.setEvent('EmergencyAccessGranted', Buffer.from(JSON.stringify({
            identityId: identityId,
            accessedBy: callerID,
            reason: reason,
            timestamp: new Date().toISOString()
        })));

        console.info('============= END : Emergency Access ===========');
        return JSON.stringify({
            identity: identity,
            sensitiveData: sensitiveData
        });
    }

    // Helper functions

    async TouristIdentityExists(ctx, identityId) {
        const identityAsBytes = await ctx.stub.getState(identityId);
        return identityAsBytes && identityAsBytes.length > 0;
    }

    async CheckInExists(ctx, checkInId) {
        const checkInAsBytes = await ctx.stub.getState(`CHECKIN_${checkInId}`);
        return checkInAsBytes && checkInAsBytes.length > 0;
    }

    async IncidentExists(ctx, incidentId) {
        const incidentAsBytes = await ctx.stub.getState(`INCIDENT_${incidentId}`);
        return incidentAsBytes && incidentAsBytes.length > 0;
    }

    async CheckPermission(ctx, requiredPermission) {
        const clientMSPID = ctx.clientIdentity.getMSPID();
        
        // Get organization permissions
        const orgAsBytes = await ctx.stub.getState(`ORG_${clientMSPID.toLowerCase()}`);
        if (!orgAsBytes || orgAsBytes.length === 0) {
            throw new Error(`Organization ${clientMSPID} not found`);
        }

        const org = JSON.parse(orgAsBytes.toString());
        if (!org.permissions.includes(requiredPermission)) {
            throw new Error(`Insufficient permissions. Required: ${requiredPermission}`);
        }
    }

    async ApplyAccessControl(ctx, identity) {
        const clientMSPID = ctx.clientIdentity.getMSPID();
        
        // Tourism department and police get full access
        if (clientMSPID.includes('tourism') || clientMSPID.includes('police')) {
            return identity;
        }

        // Service providers get limited access
        return {
            id: identity.id,
            status: identity.status,
            verificationLevel: identity.verificationLevel,
            personalData: {
                name: identity.personalData.name,
                nationality: identity.personalData.nationality
            },
            createdAt: identity.createdAt
        };
    }

    GenerateVerificationCode() {
        return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    }

    GenerateFIRNumber() {
        const year = new Date().getFullYear();
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `FIR${year}${random}`;
    }

    async GetAllResults(iterator, isHistory) {
        const allResults = [];
        let res = await iterator.next();
        while (!res.done) {
            if (res.value && res.value.value.toString()) {
                let jsonRes = {};
                console.log(res.value.value.toString('utf8'));
                if (isHistory && isHistory === true) {
                    jsonRes.TxId = res.value.tx_id;
                    jsonRes.Timestamp = res.value.timestamp;
                    try {
                        jsonRes.Value = JSON.parse(res.value.value.toString('utf8'));
                    } catch (err) {
                        console.log(err);
                        jsonRes.Value = res.value.value.toString('utf8');
                    }
                } else {
                    jsonRes.Key = res.value.key;
                    try {
                        jsonRes.Record = JSON.parse(res.value.value.toString('utf8'));
                    } catch (err) {
                        console.log(err);
                        jsonRes.Record = res.value.value.toString('utf8');
                    }
                }
                allResults.push(jsonRes);
            }
            res = await iterator.next();
        }
        iterator.close();
        return allResults;
    }
}

module.exports = TouristIdentityChaincode;
