// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Counters.sol";
import "./TravelSafetyIdentity.sol";

/**
 * @title SmartTourismPlatform
 * @dev Smart contract for managing tourism services, certifications, and interactions
 * Integrates with TravelSafetyIdentity for comprehensive tourism ecosystem
 */
contract SmartTourismPlatform is AccessControl, ReentrancyGuard {
    using Counters for Counters.Counter;

    // Role definitions
    bytes32 public constant TOURISM_AUTHORITY_ROLE = keccak256("TOURISM_AUTHORITY_ROLE");
    bytes32 public constant SERVICE_PROVIDER_ROLE = keccak256("SERVICE_PROVIDER_ROLE");
    bytes32 public constant CERTIFICATION_ROLE = keccak256("CERTIFICATION_ROLE");

    // Reference to TravelSafetyIdentity contract
    TravelSafetyIdentity public immutable identityContract;

    // Service provider types
    enum ServiceType {
        Hotel,
        Restaurant,
        Transport,
        Guide,
        Activity,
        Medical,
        Emergency
    }

    // Service provider structure
    struct ServiceProvider {
        uint256 id;
        address providerAddress;
        ServiceType serviceType;
        string name;
        string location;
        string certificationHash;
        bool isVerified;
        bool isActive;
        uint256 registrationDate;
        uint256 rating;
        uint256 totalReviews;
        string[] licenses;
        address verifiedBy;
    }

    // Service interaction structure
    struct ServiceInteraction {
        uint256 id;
        uint256 providerId;
        uint256 touristIdentityId;
        string serviceDetails;
        uint256 timestamp;
        uint256 amount;
        bool isPaid;
        uint8 rating;
        string review;
        string transactionHash;
    }

    // Check-in record structure
    struct CheckIn {
        uint256 id;
        uint256 touristIdentityId;
        uint256 providerId;
        string location;
        uint256 checkInTime;
        uint256 checkOutTime;
        bool isActive;
        string verificationCode;
    }

    // Tourism zone structure
    struct TourismZone {
        uint256 id;
        string name;
        string coordinates;
        uint256 riskLevel; // 1-5 scale
        bool isActive;
        string[] facilities;
        uint256 maxCapacity;
        uint256 currentOccupancy;
        address managedBy;
    }

    // Mappings
    mapping(uint256 => ServiceProvider) public serviceProviders;
    mapping(address => uint256) public providerAddressToId;
    mapping(uint256 => ServiceInteraction) public serviceInteractions;
    mapping(uint256 => CheckIn) public checkIns;
    mapping(uint256 => TourismZone) public tourismZones;
    mapping(uint256 => uint256[]) public touristInteractions; // touristId => interactionIds
    mapping(uint256 => uint256[]) public providerInteractions; // providerId => interactionIds
    mapping(bytes32 => bool) public usedVerificationCodes;

    // Counters
    Counters.Counter private _providerIds;
    Counters.Counter private _interactionIds;
    Counters.Counter private _checkInIds;
    Counters.Counter private _zoneIds;

    // Events
    event ServiceProviderRegistered(uint256 indexed providerId, address indexed provider, ServiceType serviceType);
    event ServiceProviderVerified(uint256 indexed providerId, address indexed verifier);
    event ServiceInteractionRecorded(uint256 indexed interactionId, uint256 indexed providerId, uint256 indexed touristId);
    event CheckInRecorded(uint256 indexed checkInId, uint256 indexed touristId, uint256 indexed providerId);
    event CheckOutRecorded(uint256 indexed checkInId, uint256 checkOutTime);
    event TourismZoneCreated(uint256 indexed zoneId, string name);
    event ZoneOccupancyUpdated(uint256 indexed zoneId, uint256 occupancy);

    constructor(address _identityContract) {
        require(_identityContract != address(0), "Invalid identity contract address");
        identityContract = TravelSafetyIdentity(_identityContract);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /**
     * @dev Register a new service provider
     */
    function registerServiceProvider(
        ServiceType _serviceType,
        string memory _name,
        string memory _location,
        string memory _certificationHash,
        string[] memory _licenses
    ) external returns (uint256) {
        require(providerAddressToId[msg.sender] == 0, "Provider already registered");
        require(bytes(_name).length > 0, "Name required");

        _providerIds.increment();
        uint256 providerId = _providerIds.current();

        serviceProviders[providerId] = ServiceProvider({
            id: providerId,
            providerAddress: msg.sender,
            serviceType: _serviceType,
            name: _name,
            location: _location,
            certificationHash: _certificationHash,
            isVerified: false,
            isActive: true,
            registrationDate: block.timestamp,
            rating: 0,
            totalReviews: 0,
            licenses: _licenses,
            verifiedBy: address(0)
        });

        providerAddressToId[msg.sender] = providerId;

        emit ServiceProviderRegistered(providerId, msg.sender, _serviceType);
        return providerId;
    }

    /**
     * @dev Verify a service provider
     */
    function verifyServiceProvider(uint256 _providerId) external onlyRole(CERTIFICATION_ROLE) {
        require(serviceProviders[_providerId].id != 0, "Provider not found");
        require(!serviceProviders[_providerId].isVerified, "Provider already verified");

        serviceProviders[_providerId].isVerified = true;
        serviceProviders[_providerId].verifiedBy = msg.sender;

        emit ServiceProviderVerified(_providerId, msg.sender);
    }

    /**
     * @dev Record a service interaction
     */
    function recordServiceInteraction(
        uint256 _providerId,
        uint256 _touristIdentityId,
        string memory _serviceDetails,
        uint256 _amount,
        string memory _transactionHash
    ) external returns (uint256) {
        require(serviceProviders[_providerId].id != 0, "Provider not found");
        require(serviceProviders[_providerId].isVerified, "Provider not verified");
        require(identityContract.isValidIdentity(_touristIdentityId), "Invalid tourist identity");

        _interactionIds.increment();
        uint256 interactionId = _interactionIds.current();

        serviceInteractions[interactionId] = ServiceInteraction({
            id: interactionId,
            providerId: _providerId,
            touristIdentityId: _touristIdentityId,
            serviceDetails: _serviceDetails,
            timestamp: block.timestamp,
            amount: _amount,
            isPaid: _amount > 0,
            rating: 0,
            review: "",
            transactionHash: _transactionHash
        });

        touristInteractions[_touristIdentityId].push(interactionId);
        providerInteractions[_providerId].push(interactionId);

        emit ServiceInteractionRecorded(interactionId, _providerId, _touristIdentityId);
        return interactionId;
    }

    /**
     * @dev Record tourist check-in at a service provider
     */
    function recordCheckIn(
        uint256 _providerId,
        uint256 _touristIdentityId,
        string memory _location,
        string memory _verificationCode
    ) external returns (uint256) {
        require(serviceProviders[_providerId].id != 0, "Provider not found");
        require(identityContract.isValidIdentity(_touristIdentityId), "Invalid tourist identity");
        
        bytes32 codeHash = keccak256(abi.encodePacked(_verificationCode));
        require(!usedVerificationCodes[codeHash], "Verification code already used");

        _checkInIds.increment();
        uint256 checkInId = _checkInIds.current();

        checkIns[checkInId] = CheckIn({
            id: checkInId,
            touristIdentityId: _touristIdentityId,
            providerId: _providerId,
            location: _location,
            checkInTime: block.timestamp,
            checkOutTime: 0,
            isActive: true,
            verificationCode: _verificationCode
        });

        usedVerificationCodes[codeHash] = true;

        emit CheckInRecorded(checkInId, _touristIdentityId, _providerId);
        return checkInId;
    }

    /**
     * @dev Record tourist check-out
     */
    function recordCheckOut(uint256 _checkInId) external {
        require(checkIns[_checkInId].id != 0, "Check-in not found");
        require(checkIns[_checkInId].isActive, "Check-in already completed");
        require(checkIns[_checkInId].checkOutTime == 0, "Already checked out");

        // Verify caller has permission (provider or tourist)
        uint256 providerId = checkIns[_checkInId].providerId;
        bool isProvider = serviceProviders[providerId].providerAddress == msg.sender;
        
        // Get tourist wallet address from identity contract
        (, address touristWallet, , , , , , , , , , , ) = identityContract.identities(checkIns[_checkInId].touristIdentityId);
        bool isTourist = touristWallet == msg.sender;
        
        require(isProvider || isTourist, "Unauthorized");

        checkIns[_checkInId].checkOutTime = block.timestamp;
        checkIns[_checkInId].isActive = false;

        emit CheckOutRecorded(_checkInId, block.timestamp);
    }

    /**
     * @dev Create a tourism zone
     */
    function createTourismZone(
        string memory _name,
        string memory _coordinates,
        uint256 _riskLevel,
        string[] memory _facilities,
        uint256 _maxCapacity
    ) external onlyRole(TOURISM_AUTHORITY_ROLE) returns (uint256) {
        require(bytes(_name).length > 0, "Name required");
        require(_riskLevel >= 1 && _riskLevel <= 5, "Invalid risk level");

        _zoneIds.increment();
        uint256 zoneId = _zoneIds.current();

        tourismZones[zoneId] = TourismZone({
            id: zoneId,
            name: _name,
            coordinates: _coordinates,
            riskLevel: _riskLevel,
            isActive: true,
            facilities: _facilities,
            maxCapacity: _maxCapacity,
            currentOccupancy: 0,
            managedBy: msg.sender
        });

        emit TourismZoneCreated(zoneId, _name);
        return zoneId;
    }

    /**
     * @dev Update zone occupancy
     */
    function updateZoneOccupancy(uint256 _zoneId, uint256 _occupancy) external onlyRole(TOURISM_AUTHORITY_ROLE) {
        require(tourismZones[_zoneId].id != 0, "Zone not found");
        require(_occupancy <= tourismZones[_zoneId].maxCapacity, "Occupancy exceeds capacity");

        tourismZones[_zoneId].currentOccupancy = _occupancy;

        emit ZoneOccupancyUpdated(_zoneId, _occupancy);
    }

    /**
     * @dev Add review and rating for a service interaction
     */
    function addReview(
        uint256 _interactionId,
        uint8 _rating,
        string memory _review
    ) external {
        require(serviceInteractions[_interactionId].id != 0, "Interaction not found");
        require(_rating >= 1 && _rating <= 5, "Invalid rating");
        
        // Verify caller is the tourist who had the interaction
        (, address touristWallet, , , , , , , , , , , ) = identityContract.identities(serviceInteractions[_interactionId].touristIdentityId);
        require(touristWallet == msg.sender, "Unauthorized");

        serviceInteractions[_interactionId].rating = _rating;
        serviceInteractions[_interactionId].review = _review;

        // Update provider's overall rating
        uint256 providerId = serviceInteractions[_interactionId].providerId;
        ServiceProvider storage provider = serviceProviders[providerId];
        
        provider.totalReviews++;
        provider.rating = ((provider.rating * (provider.totalReviews - 1)) + _rating) / provider.totalReviews;
    }

    /**
     * @dev Get tourist's service interactions
     */
    function getTouristInteractions(uint256 _touristId) external view returns (uint256[] memory) {
        return touristInteractions[_touristId];
    }

    /**
     * @dev Get provider's service interactions
     */
    function getProviderInteractions(uint256 _providerId) external view returns (uint256[] memory) {
        return providerInteractions[_providerId];
    }

    /**
     * @dev Get active check-ins for a tourist
     */
    function getActiveCheckIns(uint256 _touristId) external view returns (uint256[] memory) {
        uint256[] memory allCheckIns = new uint256[](_checkInIds.current());
        uint256 activeCount = 0;

        for (uint256 i = 1; i <= _checkInIds.current(); i++) {
            if (checkIns[i].touristIdentityId == _touristId && checkIns[i].isActive) {
                allCheckIns[activeCount] = i;
                activeCount++;
            }
        }

        // Resize array to actual count
        uint256[] memory activeCheckIns = new uint256[](activeCount);
        for (uint256 i = 0; i < activeCount; i++) {
            activeCheckIns[i] = allCheckIns[i];
        }

        return activeCheckIns;
    }

    /**
     * @dev Get zone statistics
     */
    function getZoneStatistics(uint256 _zoneId) external view returns (
        string memory name,
        uint256 currentOccupancy,
        uint256 maxCapacity,
        uint256 riskLevel,
        uint256 occupancyRate
    ) {
        require(tourismZones[_zoneId].id != 0, "Zone not found");
        
        TourismZone memory zone = tourismZones[_zoneId];
        uint256 occupancyRate = zone.maxCapacity > 0 ? (zone.currentOccupancy * 100) / zone.maxCapacity : 0;
        
        return (
            zone.name,
            zone.currentOccupancy,
            zone.maxCapacity,
            zone.riskLevel,
            occupancyRate
        );
    }

    /**
     * @dev Get total counts
     */
    function getTotalCounts() external view returns (
        uint256 totalProviders,
        uint256 totalInteractions,
        uint256 totalCheckIns,
        uint256 totalZones
    ) {
        return (
            _providerIds.current(),
            _interactionIds.current(),
            _checkInIds.current(),
            _zoneIds.current()
        );
    }
}
