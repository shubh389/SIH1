const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("TravelSafetyIdentity", function () {
  let TravelSafetyIdentity;
  let identityContract;
  let owner;
  let verifier;
  let authority;
  let emergency;
  let tourist;
  let addrs;

  const ONE_YEAR = 365 * 24 * 60 * 60; // 1 year in seconds

  beforeEach(async function () {
    // Get signers
    [owner, verifier, authority, emergency, tourist, ...addrs] = await ethers.getSigners();

    // Deploy contract
    TravelSafetyIdentity = await ethers.getContractFactory("TravelSafetyIdentity");
    identityContract = await TravelSafetyIdentity.deploy();
    await identityContract.waitForDeployment();

    // Grant roles
    const VERIFIER_ROLE = await identityContract.VERIFIER_ROLE();
    const AUTHORITY_ROLE = await identityContract.AUTHORITY_ROLE();
    const EMERGENCY_ROLE = await identityContract.EMERGENCY_ROLE();

    await identityContract.grantRole(VERIFIER_ROLE, verifier.address);
    await identityContract.grantRole(AUTHORITY_ROLE, authority.address);
    await identityContract.grantRole(EMERGENCY_ROLE, emergency.address);
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      const DEFAULT_ADMIN_ROLE = await identityContract.DEFAULT_ADMIN_ROLE();
      expect(await identityContract.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
    });

    it("Should initialize with zero identities", async function () {
      expect(await identityContract.getTotalIdentities()).to.equal(0);
    });
  });

  describe("Identity Creation", function () {
    it("Should create a new identity successfully", async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      const tx = await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport", "aadhaar"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await expect(tx)
        .to.emit(identityContract, "IdentityCreated")
        .withArgs(1, tourist.address, 0); // KYCLevel.Basic = 0

      const identity = await identityContract.identities(1);
      expect(identity.walletAddress).to.equal(tourist.address);
      expect(identity.status).to.equal(0); // IdentityStatus.Pending
      expect(identity.kycLevel).to.equal(0); // KYCLevel.Basic
    });

    it("Should prevent duplicate identity creation", async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await expect(
        identityContract.connect(tourist).createIdentity(
          "encrypted_personal_data_hash_2",
          "document_hash_456",
          ["passport"],
          "encrypted_emergency_contacts",
          expiresAt
        )
      ).to.be.revertedWith("Identity already exists for this wallet");
    });

    it("Should prevent duplicate document hash", async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await expect(
        identityContract.connect(addrs[0]).createIdentity(
          "encrypted_personal_data_hash_2",
          "document_hash_123", // Same document hash
          ["passport"],
          "encrypted_emergency_contacts",
          expiresAt
        )
      ).to.be.revertedWith("Document already registered");
    });
  });

  describe("Identity Verification", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport", "aadhaar"],
        "encrypted_emergency_contacts",
        expiresAt
      );
    });

    it("Should verify identity successfully", async function () {
      const tx = await identityContract.connect(verifier).verifyIdentity(1, 2); // KYCLevel.Premium

      await expect(tx)
        .to.emit(identityContract, "IdentityVerified")
        .withArgs(1, verifier.address, 2);

      const identity = await identityContract.identities(1);
      expect(identity.status).to.equal(1); // IdentityStatus.Verified
      expect(identity.kycLevel).to.equal(2); // KYCLevel.Premium
      expect(identity.verifiedBy).to.equal(verifier.address);
    });

    it("Should prevent non-verifier from verifying", async function () {
      await expect(
        identityContract.connect(tourist).verifyIdentity(1, 1)
      ).to.be.revertedWith("AccessControl:");
    });

    it("Should prevent verifying non-existent identity", async function () {
      await expect(
        identityContract.connect(verifier).verifyIdentity(999, 1)
      ).to.be.revertedWith("Identity not found");
    });
  });

  describe("Travel Itinerary", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await identityContract.connect(verifier).verifyIdentity(1, 1);
    });

    it("Should add itinerary successfully", async function () {
      const currentTime = await time.latest();
      const startDate = currentTime + 86400; // Tomorrow
      const endDate = startDate + (7 * 86400); // One week later

      const tx = await identityContract.connect(tourist).addItinerary(
        "New Delhi, India",
        startDate,
        endDate,
        "accommodation_hash",
        "transportation_hash"
      );

      await expect(tx)
        .to.emit(identityContract, "ItineraryAdded")
        .withArgs(1, "New Delhi, India");

      const itineraries = await identityContract.getItineraries(1);
      expect(itineraries.length).to.equal(1);
      expect(itineraries[0].destination).to.equal("New Delhi, India");
    });

    it("Should prevent unverified tourist from adding itinerary", async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;
      const startDate = currentTime + 86400;
      const endDate = startDate + (7 * 86400);

      // Create new unverified identity
      await identityContract.connect(addrs[0]).createIdentity(
        "encrypted_data",
        "doc_hash_456",
        ["passport"],
        "emergency_contacts",
        expiresAt
      );

      await expect(
        identityContract.connect(addrs[0]).addItinerary(
          "Mumbai, India",
          startDate,
          endDate,
          "accommodation_hash",
          "transportation_hash"
        )
      ).to.be.revertedWith("Identity not verified");
    });
  });

  describe("Safety Reports", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await identityContract.connect(verifier).verifyIdentity(1, 1);
    });

    it("Should submit safety report successfully", async function () {
      const tx = await identityContract.connect(tourist).submitSafetyReport(
        "theft",
        "Delhi Metro Station",
        "Wallet stolen from pocket",
        "evidence_hash_123"
      );

      await expect(tx)
        .to.emit(identityContract, "SafetyReportSubmitted")
        .withArgs(1, 1, "theft");

      const report = await identityContract.safetyReports(1);
      expect(report.identityId).to.equal(1);
      expect(report.incidentType).to.equal("theft");
      expect(report.isVerified).to.be.false;
    });

    it("Should verify safety report", async function () {
      await identityContract.connect(tourist).submitSafetyReport(
        "theft",
        "Delhi Metro Station",
        "Wallet stolen from pocket",
        "evidence_hash_123"
      );

      const tx = await identityContract.connect(authority).verifySafetyReport(1);

      await expect(tx)
        .to.emit(identityContract, "SafetyReportVerified")
        .withArgs(1, authority.address);

      const report = await identityContract.safetyReports(1);
      expect(report.isVerified).to.be.true;
      expect(report.verifiedBy).to.equal(authority.address);
    });
  });

  describe("Emergency Alerts", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );
    });

    it("Should raise emergency alert", async function () {
      const tx = await identityContract.connect(tourist).raiseEmergencyAlert(
        "medical",
        "Connaught Place, Delhi"
      );

      await expect(tx)
        .to.emit(identityContract, "EmergencyAlertRaised")
        .withArgs(1, 1, "medical");

      const alert = await identityContract.emergencyAlerts(1);
      expect(alert.identityId).to.equal(1);
      expect(alert.alertType).to.equal("medical");
      expect(alert.isResolved).to.be.false;
    });

    it("Should resolve emergency alert", async function () {
      await identityContract.connect(tourist).raiseEmergencyAlert(
        "medical",
        "Connaught Place, Delhi"
      );

      const tx = await identityContract.connect(emergency).resolveEmergencyAlert(1);

      await expect(tx)
        .to.emit(identityContract, "EmergencyAlertResolved")
        .withArgs(1, emergency.address);

      const alert = await identityContract.emergencyAlerts(1);
      expect(alert.isResolved).to.be.true;
      expect(alert.respondedBy).to.equal(emergency.address);
    });
  });

  describe("Access Control", function () {
    it("Should prevent unauthorized role grants", async function () {
      const VERIFIER_ROLE = await identityContract.VERIFIER_ROLE();

      await expect(
        identityContract.connect(tourist).grantRole(VERIFIER_ROLE, tourist.address)
      ).to.be.revertedWith("AccessControl:");
    });

    it("Should allow admin to pause contract", async function () {
      await identityContract.connect(owner).pause();
      expect(await identityContract.paused()).to.be.true;

      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await expect(
        identityContract.connect(tourist).createIdentity(
          "encrypted_data",
          "doc_hash",
          ["passport"],
          "emergency_contacts",
          expiresAt
        )
      ).to.be.revertedWith("Pausable: paused");
    });
  });

  describe("Utility Functions", function () {
    beforeEach(async function () {
      const currentTime = await time.latest();
      const expiresAt = currentTime + ONE_YEAR;

      await identityContract.connect(tourist).createIdentity(
        "encrypted_personal_data_hash",
        "document_hash_123",
        ["passport"],
        "encrypted_emergency_contacts",
        expiresAt
      );

      await identityContract.connect(verifier).verifyIdentity(1, 1);
    });

    it("Should get identity by wallet address", async function () {
      const identity = await identityContract.getIdentityByWallet(tourist.address);
      expect(identity.id).to.equal(1);
      expect(identity.walletAddress).to.equal(tourist.address);
    });

    it("Should validate active identity", async function () {
      const isValid = await identityContract.isValidIdentity(1);
      expect(isValid).to.be.true;
    });

    it("Should return false for expired identity", async function () {
      // Fast forward time beyond expiry
      await time.increase(ONE_YEAR + 1);
      
      const isValid = await identityContract.isValidIdentity(1);
      expect(isValid).to.be.false;
    });
  });
});
