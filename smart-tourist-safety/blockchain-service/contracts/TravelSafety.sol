// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title TravelSafety
 * @dev Simplified smart contract for Digital Tourist ID and Safety Reports
 * Stores IPFS CIDs of encrypted data on-chain for transparency and immutability
 */
contract TravelSafety is Ownable, Pausable, ReentrancyGuard {
    using Counters for Counters.Counter;

    // Counters for unique IDs
    Counters.Counter private _digitalIdCounter;
    Counters.Counter private _reportCounter;

    // Digital Identity structure
    struct DigitalID {
        uint256 id;
        address owner;
        string didHash; // IPFS CID of encrypted DID document
        uint256 createdAt;
        bool isActive;
        uint256 verificationLevel; // 0=unverified, 1=basic, 2=standard, 3=premium
        address verifiedBy;
        uint256 verifiedAt;
    }

    // Safety Report structure
    struct SafetyReport {
        uint256 id;
        uint256 digitalId;
        address reporter;
        string reportHash; // IPFS CID of encrypted report
        uint256 timestamp;
        bool isVerified;
        address verifiedBy;
        uint256 verifiedAt;
        string category; // "theft", "harassment", "medical", "fraud", etc.
        string location; // General location (city/area)
    }

    // Mappings
    mapping(uint256 => DigitalID) public digitalIds;
    mapping(address => uint256) public walletToDigitalId;
    mapping(uint256 => SafetyReport) public safetyReports;
    mapping(uint256 => uint256[]) public digitalIdReports; // digitalId => reportIds
    mapping(address => bool) public authorizedVerifiers;

    // Events
    event DigitalIDCreated(
        uint256 indexed digitalId,
        address indexed owner,
        string didHash,
        uint256 timestamp
    );

    event ReportSubmitted(
        uint256 indexed reportId,
        uint256 indexed digitalId,
        address indexed reporter,
        string reportHash,
        string category,
        uint256 timestamp
    );

    event ReportVerified(
        uint256 indexed reportId,
        address indexed verifier,
        bool verified,
        uint256 timestamp
    );

    event DigitalIDVerified(
        uint256 indexed digitalId,
        address indexed verifier,
        uint256 verificationLevel,
        uint256 timestamp
    );

    event VerifierAdded(address indexed verifier);
    event VerifierRemoved(address indexed verifier);

    // Modifiers
    modifier onlyVerifier() {
        require(authorizedVerifiers[msg.sender] || msg.sender == owner(), "Not authorized verifier");
        _;
    }

    modifier validDigitalId(uint256 digitalId) {
        require(digitalId > 0 && digitalId <= _digitalIdCounter.current(), "Invalid digital ID");
        require(digitalIds[digitalId].isActive, "Digital ID is inactive");
        _;
    }

    constructor() {
        // Owner is automatically an authorized verifier
        authorizedVerifiers[msg.sender] = true;
    }

    /**
     * @dev Create a new Digital ID for a tourist
     * @param didHash IPFS CID of encrypted DID document
     */
    function createDigitalID(string memory didHash) 
        external 
        whenNotPaused 
        nonReentrant 
        returns (uint256) 
    {
        require(bytes(didHash).length > 0, "DID hash cannot be empty");
        require(walletToDigitalId[msg.sender] == 0, "Digital ID already exists for this wallet");

        _digitalIdCounter.increment();
        uint256 newDigitalId = _digitalIdCounter.current();

        digitalIds[newDigitalId] = DigitalID({
            id: newDigitalId,
            owner: msg.sender,
            didHash: didHash,
            createdAt: block.timestamp,
            isActive: true,
            verificationLevel: 0, // Unverified initially
            verifiedBy: address(0),
            verifiedAt: 0
        });

        walletToDigitalId[msg.sender] = newDigitalId;

        emit DigitalIDCreated(newDigitalId, msg.sender, didHash, block.timestamp);
        
        return newDigitalId;
    }

    /**
     * @dev Submit a safety report
     * @param digitalId The digital ID of the reporter
     * @param reportHash IPFS CID of encrypted report
     * @param category Category of the report
     * @param location General location of the incident
     */
    function submitReport(
        uint256 digitalId,
        string memory reportHash,
        string memory category,
        string memory location
    ) 
        external 
        whenNotPaused 
        nonReentrant
        validDigitalId(digitalId)
        returns (uint256) 
    {
        require(bytes(reportHash).length > 0, "Report hash cannot be empty");
        require(bytes(category).length > 0, "Category cannot be empty");
        require(digitalIds[digitalId].owner == msg.sender, "Not the owner of this Digital ID");

        _reportCounter.increment();
        uint256 newReportId = _reportCounter.current();

        safetyReports[newReportId] = SafetyReport({
            id: newReportId,
            digitalId: digitalId,
            reporter: msg.sender,
            reportHash: reportHash,
            timestamp: block.timestamp,
            isVerified: false,
            verifiedBy: address(0),
            verifiedAt: 0,
            category: category,
            location: location
        });

        digitalIdReports[digitalId].push(newReportId);

        emit ReportSubmitted(
            newReportId,
            digitalId,
            msg.sender,
            reportHash,
            category,
            block.timestamp
        );

        return newReportId;
    }

    /**
     * @dev Verify a safety report (admin/verifier only)
     * @param reportId The ID of the report to verify
     * @param verified Whether the report is verified or not
     */
    function verifyReport(uint256 reportId, bool verified) 
        external 
        onlyVerifier 
        whenNotPaused 
    {
        require(reportId > 0 && reportId <= _reportCounter.current(), "Invalid report ID");
        
        SafetyReport storage report = safetyReports[reportId];
        require(!report.isVerified, "Report already verified");

        report.isVerified = verified;
        report.verifiedBy = msg.sender;
        report.verifiedAt = block.timestamp;

        emit ReportVerified(reportId, msg.sender, verified, block.timestamp);
    }

    /**
     * @dev Verify a Digital ID (admin/verifier only)
     * @param digitalId The ID to verify
     * @param verificationLevel Level of verification (1-3)
     */
    function verifyDigitalID(uint256 digitalId, uint256 verificationLevel) 
        external 
        onlyVerifier 
        whenNotPaused
        validDigitalId(digitalId)
    {
        require(verificationLevel >= 1 && verificationLevel <= 3, "Invalid verification level");
        
        DigitalID storage did = digitalIds[digitalId];
        did.verificationLevel = verificationLevel;
        did.verifiedBy = msg.sender;
        did.verifiedAt = block.timestamp;

        emit DigitalIDVerified(digitalId, msg.sender, verificationLevel, block.timestamp);
    }

    /**
     * @dev Add an authorized verifier
     * @param verifier Address to add as verifier
     */
    function addVerifier(address verifier) external onlyOwner {
        require(verifier != address(0), "Invalid verifier address");
        require(!authorizedVerifiers[verifier], "Already a verifier");
        
        authorizedVerifiers[verifier] = true;
        emit VerifierAdded(verifier);
    }

    /**
     * @dev Remove an authorized verifier
     * @param verifier Address to remove from verifiers
     */
    function removeVerifier(address verifier) external onlyOwner {
        require(authorizedVerifiers[verifier], "Not a verifier");
        require(verifier != owner(), "Cannot remove owner");
        
        authorizedVerifiers[verifier] = false;
        emit VerifierRemoved(verifier);
    }

    /**
     * @dev Deactivate a Digital ID (emergency use)
     * @param digitalId The ID to deactivate
     */
    function deactivateDigitalID(uint256 digitalId) 
        external 
        onlyOwner 
        validDigitalId(digitalId) 
    {
        digitalIds[digitalId].isActive = false;
    }

    /**
     * @dev Get reports for a specific Digital ID
     * @param digitalId The digital ID to get reports for
     */
    function getReportsForDigitalId(uint256 digitalId) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return digitalIdReports[digitalId];
    }

    /**
     * @dev Get total number of Digital IDs created
     */
    function getTotalDigitalIds() external view returns (uint256) {
        return _digitalIdCounter.current();
    }

    /**
     * @dev Get total number of safety reports
     */
    function getTotalReports() external view returns (uint256) {
        return _reportCounter.current();
    }

    /**
     * @dev Check if an address is an authorized verifier
     * @param verifier Address to check
     */
    function isVerifier(address verifier) external view returns (bool) {
        return authorizedVerifiers[verifier] || verifier == owner();
    }

    /**
     * @dev Get Digital ID by wallet address
     * @param wallet The wallet address
     */
    function getDigitalIdByWallet(address wallet) external view returns (uint256) {
        return walletToDigitalId[wallet];
    }

    /**
     * @dev Emergency pause function
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Unpause function
     */
    function unpause() external onlyOwner {
        _unpause();
    }
}
