// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title TravelSafetyIdentity
 * @dev Smart contract for managing blockchain-powered digital tourist identities
 * Provides secure, tamper-proof identity management with KYC verification
 */
contract TravelSafetyIdentity is AccessControl, ReentrancyGuard, Pausable {
    using Counters for Counters.Counter;
    using ECDSA for bytes32;

    // Role definitions
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant VERIFIER_ROLE = keccak256("VERIFIER_ROLE");
    bytes32 public constant AUTHORITY_ROLE = keccak256("AUTHORITY_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");

    // Counter for unique identity IDs
    Counters.Counter private _identityIds;

    // Identity status enumeration
    enum IdentityStatus {
        Pending,
        Verified,
        Suspended,
        Revoked
    }

    // KYC verification levels
    enum KYCLevel {
        Basic, // Basic information
        Standard, // Government ID verified
        Premium, // Full biometric verification
        Diplomatic // Special diplomatic status
    }

    // Tourist Identity structure
    struct TouristIdentity {
        uint256 id;
        address walletAddress;
        string encryptedPersonalData; // IPFS hash of encrypted data
        string documentHash; // Hash of identity documents
        KYCLevel kycLevel;
        IdentityStatus status;
        uint256 createdAt;
        uint256 updatedAt;
        uint256 expiresAt;
        address verifiedBy;
        string[] linkedDocuments; // Aadhaar, Passport, etc.
        string emergencyContacts; // Encrypted emergency contact info
        bool isActive;
    }

    // Travel itinerary structure
    struct TravelItinerary {
        uint256 identityId;
        string destination;
        uint256 startDate;
        uint256 endDate;
        string accommodationHash;
        string transportationHash;
        bool isActive;
        uint256 createdAt;
    }

    // Safety report structure
    struct SafetyReport {
        uint256 id;
        uint256 identityId;
        string incidentType;
        string location;
        string description;
        string evidenceHash;
        uint256 timestamp;
        address reportedBy;
        bool isVerified;
        address verifiedBy;
        uint256 verificationTime;
    }

    // Emergency alert structure
    struct EmergencyAlert {
        uint256 id;
        uint256 identityId;
        string alertType;
        string location;
        uint256 timestamp;
        bool isResolved;
        address respondedBy;
        uint256 responseTime;
    }

    // Mappings
    mapping(uint256 => TouristIdentity) public identities;
    mapping(address => uint256) public walletToIdentity;
    mapping(uint256 => TravelItinerary[]) public itineraries;
    mapping(uint256 => SafetyReport) public safetyReports;
    mapping(uint256 => EmergencyAlert) public emergencyAlerts;
    mapping(bytes32 => bool) public documentHashes;

    // Counters
    Counters.Counter private _safetyReportIds;
    Counters.Counter private _emergencyAlertIds;

    // Events
    event IdentityCreated(
        uint256 indexed identityId,
        address indexed wallet,
        KYCLevel kycLevel
    );
    event IdentityVerified(
        uint256 indexed identityId,
        address indexed verifier,
        KYCLevel kycLevel
    );
    event IdentityUpdated(uint256 indexed identityId, address indexed updater);
    event ItineraryAdded(uint256 indexed identityId, string destination);
    event SafetyReportSubmitted(
        uint256 indexed reportId,
        uint256 indexed identityId,
        string incidentType
    );
    event SafetyReportVerified(
        uint256 indexed reportId,
        address indexed verifier
    );
    event EmergencyAlertRaised(
        uint256 indexed alertId,
        uint256 indexed identityId,
        string alertType
    );
    event EmergencyAlertResolved(
        uint256 indexed alertId,
        address indexed responder
    );
    event DocumentLinked(uint256 indexed identityId, string documentType);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
    }

    /**
     * @dev Create a new tourist identity
     */
    function createIdentity(
        string memory _encryptedPersonalData,
        string memory _documentHash,
        string[] memory _linkedDocuments,
        string memory _emergencyContacts,
        uint256 _expiresAt
    ) external whenNotPaused returns (uint256) {
        require(
            walletToIdentity[msg.sender] == 0,
            "Identity already exists for this wallet"
        );
        require(
            bytes(_encryptedPersonalData).length > 0,
            "Personal data required"
        );
        require(_expiresAt > block.timestamp, "Invalid expiration date");

        _identityIds.increment();
        uint256 newIdentityId = _identityIds.current();

        bytes32 docHash = keccak256(abi.encodePacked(_documentHash));
        require(!documentHashes[docHash], "Document already registered");
        documentHashes[docHash] = true;

        identities[newIdentityId] = TouristIdentity({
            id: newIdentityId,
            walletAddress: msg.sender,
            encryptedPersonalData: _encryptedPersonalData,
            documentHash: _documentHash,
            kycLevel: KYCLevel.Basic,
            status: IdentityStatus.Pending,
            createdAt: block.timestamp,
            updatedAt: block.timestamp,
            expiresAt: _expiresAt,
            verifiedBy: address(0),
            linkedDocuments: _linkedDocuments,
            emergencyContacts: _emergencyContacts,
            isActive: true
        });

        walletToIdentity[msg.sender] = newIdentityId;

        emit IdentityCreated(newIdentityId, msg.sender, KYCLevel.Basic);

        for (uint i = 0; i < _linkedDocuments.length; i++) {
            emit DocumentLinked(newIdentityId, _linkedDocuments[i]);
        }

        return newIdentityId;
    }

    /**
     * @dev Verify a tourist identity
     */
    function verifyIdentity(
        uint256 _identityId,
        KYCLevel _kycLevel
    ) external onlyRole(VERIFIER_ROLE) whenNotPaused {
        require(identities[_identityId].id != 0, "Identity not found");
        require(
            identities[_identityId].status == IdentityStatus.Pending,
            "Identity not in pending status"
        );

        identities[_identityId].status = IdentityStatus.Verified;
        identities[_identityId].kycLevel = _kycLevel;
        identities[_identityId].verifiedBy = msg.sender;
        identities[_identityId].updatedAt = block.timestamp;

        emit IdentityVerified(_identityId, msg.sender, _kycLevel);
    }

    /**
     * @dev Add travel itinerary
     */
    function addItinerary(
        string memory _destination,
        uint256 _startDate,
        uint256 _endDate,
        string memory _accommodationHash,
        string memory _transportationHash
    ) external whenNotPaused {
        uint256 identityId = walletToIdentity[msg.sender];
        require(identityId != 0, "Identity not found");
        require(
            identities[identityId].status == IdentityStatus.Verified,
            "Identity not verified"
        );
        require(_endDate > _startDate, "Invalid dates");

        itineraries[identityId].push(
            TravelItinerary({
                identityId: identityId,
                destination: _destination,
                startDate: _startDate,
                endDate: _endDate,
                accommodationHash: _accommodationHash,
                transportationHash: _transportationHash,
                isActive: true,
                createdAt: block.timestamp
            })
        );

        emit ItineraryAdded(identityId, _destination);
    }

    /**
     * @dev Submit a safety report
     */
    function submitSafetyReport(
        string memory _incidentType,
        string memory _location,
        string memory _description,
        string memory _evidenceHash
    ) external whenNotPaused returns (uint256) {
        uint256 identityId = walletToIdentity[msg.sender];
        require(identityId != 0, "Identity not found");
        require(
            identities[identityId].status == IdentityStatus.Verified,
            "Identity not verified"
        );

        _safetyReportIds.increment();
        uint256 reportId = _safetyReportIds.current();

        safetyReports[reportId] = SafetyReport({
            id: reportId,
            identityId: identityId,
            incidentType: _incidentType,
            location: _location,
            description: _description,
            evidenceHash: _evidenceHash,
            timestamp: block.timestamp,
            reportedBy: msg.sender,
            isVerified: false,
            verifiedBy: address(0),
            verificationTime: 0
        });

        emit SafetyReportSubmitted(reportId, identityId, _incidentType);
        return reportId;
    }

    /**
     * @dev Verify a safety report
     */
    function verifySafetyReport(
        uint256 _reportId
    ) external onlyRole(AUTHORITY_ROLE) {
        require(safetyReports[_reportId].id != 0, "Report not found");
        require(
            !safetyReports[_reportId].isVerified,
            "Report already verified"
        );

        safetyReports[_reportId].isVerified = true;
        safetyReports[_reportId].verifiedBy = msg.sender;
        safetyReports[_reportId].verificationTime = block.timestamp;

        emit SafetyReportVerified(_reportId, msg.sender);
    }

    /**
     * @dev Raise emergency alert
     */
    function raiseEmergencyAlert(
        string memory _alertType,
        string memory _location
    ) external whenNotPaused returns (uint256) {
        uint256 identityId = walletToIdentity[msg.sender];
        require(identityId != 0, "Identity not found");

        _emergencyAlertIds.increment();
        uint256 alertId = _emergencyAlertIds.current();

        emergencyAlerts[alertId] = EmergencyAlert({
            id: alertId,
            identityId: identityId,
            alertType: _alertType,
            location: _location,
            timestamp: block.timestamp,
            isResolved: false,
            respondedBy: address(0),
            responseTime: 0
        });

        emit EmergencyAlertRaised(alertId, identityId, _alertType);
        return alertId;
    }

    /**
     * @dev Resolve emergency alert
     */
    function resolveEmergencyAlert(
        uint256 _alertId
    ) external onlyRole(EMERGENCY_ROLE) {
        require(emergencyAlerts[_alertId].id != 0, "Alert not found");
        require(
            !emergencyAlerts[_alertId].isResolved,
            "Alert already resolved"
        );

        emergencyAlerts[_alertId].isResolved = true;
        emergencyAlerts[_alertId].respondedBy = msg.sender;
        emergencyAlerts[_alertId].responseTime = block.timestamp;

        emit EmergencyAlertResolved(_alertId, msg.sender);
    }

    /**
     * @dev Get identity by wallet address
     */
    function getIdentityByWallet(
        address _wallet
    ) external view returns (TouristIdentity memory) {
        uint256 identityId = walletToIdentity[_wallet];
        require(identityId != 0, "Identity not found");
        return identities[identityId];
    }

    /**
     * @dev Get itineraries for identity
     */
    function getItineraries(
        uint256 _identityId
    ) external view returns (TravelItinerary[] memory) {
        return itineraries[_identityId];
    }

    /**
     * @dev Check if identity is valid and active
     */
    function isValidIdentity(uint256 _identityId) external view returns (bool) {
        TouristIdentity memory identity = identities[_identityId];
        return
            identity.id != 0 &&
            identity.status == IdentityStatus.Verified &&
            identity.isActive &&
            identity.expiresAt > block.timestamp;
    }

    /**
     * @dev Emergency pause function
     */
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    /**
     * @dev Unpause function
     */
    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    /**
     * @dev Get total identities count
     */
    function getTotalIdentities() external view returns (uint256) {
        return _identityIds.current();
    }

    /**
     * @dev Get total safety reports count
     */
    function getTotalSafetyReports() external view returns (uint256) {
        return _safetyReportIds.current();
    }

    /**
     * @dev Get total emergency alerts count
     */
    function getTotalEmergencyAlerts() external view returns (uint256) {
        return _emergencyAlertIds.current();
    }
}
