const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("TravelSafety", function () {
    let TravelSafety;
    let travelSafety;
    let owner;
    let verifier;
    let tourist1;
    let tourist2;
    let unauthorizedUser;

    // Sample IPFS CIDs for testing
    const sampleDIDHash = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
    const sampleReportHash = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdH";
    const sampleReportHash2 = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdI";

    beforeEach(async function () {
        // Get signers
        [owner, verifier, tourist1, tourist2, unauthorizedUser] = await ethers.getSigners();

        // Deploy contract
        TravelSafety = await ethers.getContractFactory("TravelSafety");
        travelSafety = await TravelSafety.deploy();
        await travelSafety.waitForDeployment();

        // Add verifier
        await travelSafety.addVerifier(verifier.address);
    });

    describe("Deployment", function () {
        it("Should set the right owner", async function () {
            expect(await travelSafety.owner()).to.equal(owner.address);
        });

        it("Should set owner as authorized verifier", async function () {
            expect(await travelSafety.isVerifier(owner.address)).to.be.true;
        });

        it("Should initialize with zero digital IDs and reports", async function () {
            expect(await travelSafety.getTotalDigitalIds()).to.equal(0);
            expect(await travelSafety.getTotalReports()).to.equal(0);
        });
    });

    describe("Digital ID Creation", function () {
        it("Should create a new digital ID successfully", async function () {
            const tx = await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
            
            await expect(tx)
                .to.emit(travelSafety, "DigitalIDCreated")
                .withArgs(1, tourist1.address, sampleDIDHash, await time.latest());

            // Verify digital ID was created
            const digitalId = await travelSafety.digitalIds(1);
            expect(digitalId.owner).to.equal(tourist1.address);
            expect(digitalId.didHash).to.equal(sampleDIDHash);
            expect(digitalId.isActive).to.be.true;
            expect(digitalId.verificationLevel).to.equal(0);

            // Verify wallet mapping
            expect(await travelSafety.getDigitalIdByWallet(tourist1.address)).to.equal(1);
        });

        it("Should prevent creating duplicate digital ID for same wallet", async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);

            await expect(
                travelSafety.connect(tourist1).createDigitalID(sampleDIDHash)
            ).to.be.revertedWith("Digital ID already exists for this wallet");
        });

        it("Should prevent creating digital ID with empty hash", async function () {
            await expect(
                travelSafety.connect(tourist1).createDigitalID("")
            ).to.be.revertedWith("DID hash cannot be empty");
        });

        it("Should increment digital ID counter correctly", async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
            await travelSafety.connect(tourist2).createDigitalID(sampleDIDHash + "2");

            expect(await travelSafety.getTotalDigitalIds()).to.equal(2);

            const digitalId1 = await travelSafety.digitalIds(1);
            const digitalId2 = await travelSafety.digitalIds(2);

            expect(digitalId1.owner).to.equal(tourist1.address);
            expect(digitalId2.owner).to.equal(tourist2.address);
        });
    });

    describe("Safety Report Submission", function () {
        beforeEach(async function () {
            // Create a digital ID first
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
        });

        it("Should submit a safety report successfully", async function () {
            const category = "theft";
            const location = "New Delhi";

            const tx = await travelSafety.connect(tourist1).submitReport(
                1, // digitalId
                sampleReportHash,
                category,
                location
            );

            await expect(tx)
                .to.emit(travelSafety, "ReportSubmitted")
                .withArgs(1, 1, tourist1.address, sampleReportHash, category, await time.latest());

            // Verify report was created
            const report = await travelSafety.safetyReports(1);
            expect(report.digitalId).to.equal(1);
            expect(report.reporter).to.equal(tourist1.address);
            expect(report.reportHash).to.equal(sampleReportHash);
            expect(report.category).to.equal(category);
            expect(report.location).to.equal(location);
            expect(report.isVerified).to.be.false;

            // Verify report is linked to digital ID
            const reports = await travelSafety.getReportsForDigitalId(1);
            expect(reports).to.have.lengthOf(1);
            expect(reports[0]).to.equal(1);
        });

        it("Should prevent submitting report with invalid digital ID", async function () {
            await expect(
                travelSafety.connect(tourist1).submitReport(
                    999, // Invalid digital ID
                    sampleReportHash,
                    "theft",
                    "Delhi"
                )
            ).to.be.revertedWith("Invalid digital ID");
        });

        it("Should prevent non-owner from submitting report for digital ID", async function () {
            await expect(
                travelSafety.connect(tourist2).submitReport(
                    1, // tourist1's digital ID
                    sampleReportHash,
                    "theft",
                    "Delhi"
                )
            ).to.be.revertedWith("Not the owner of this Digital ID");
        });

        it("Should prevent submitting report with empty data", async function () {
            await expect(
                travelSafety.connect(tourist1).submitReport(1, "", "theft", "Delhi")
            ).to.be.revertedWith("Report hash cannot be empty");

            await expect(
                travelSafety.connect(tourist1).submitReport(1, sampleReportHash, "", "Delhi")
            ).to.be.revertedWith("Category cannot be empty");
        });

        it("Should allow multiple reports from same digital ID", async function () {
            await travelSafety.connect(tourist1).submitReport(1, sampleReportHash, "theft", "Delhi");
            await travelSafety.connect(tourist1).submitReport(1, sampleReportHash2, "harassment", "Mumbai");

            expect(await travelSafety.getTotalReports()).to.equal(2);

            const reports = await travelSafety.getReportsForDigitalId(1);
            expect(reports).to.have.lengthOf(2);
            expect(reports[0]).to.equal(1);
            expect(reports[1]).to.equal(2);
        });
    });

    describe("Report Verification", function () {
        beforeEach(async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
            await travelSafety.connect(tourist1).submitReport(1, sampleReportHash, "theft", "Delhi");
        });

        it("Should verify report successfully by authorized verifier", async function () {
            const tx = await travelSafety.connect(verifier).verifyReport(1, true);

            await expect(tx)
                .to.emit(travelSafety, "ReportVerified")
                .withArgs(1, verifier.address, true, await time.latest());

            const report = await travelSafety.safetyReports(1);
            expect(report.isVerified).to.be.true;
            expect(report.verifiedBy).to.equal(verifier.address);
        });

        it("Should verify report successfully by owner", async function () {
            const tx = await travelSafety.connect(owner).verifyReport(1, true);

            await expect(tx)
                .to.emit(travelSafety, "ReportVerified")
                .withArgs(1, owner.address, true, await time.latest());

            const report = await travelSafety.safetyReports(1);
            expect(report.isVerified).to.be.true;
            expect(report.verifiedBy).to.equal(owner.address);
        });

        it("Should prevent unauthorized user from verifying report", async function () {
            await expect(
                travelSafety.connect(unauthorizedUser).verifyReport(1, true)
            ).to.be.revertedWith("Not authorized verifier");
        });

        it("Should prevent verifying invalid report ID", async function () {
            await expect(
                travelSafety.connect(verifier).verifyReport(999, true)
            ).to.be.revertedWith("Invalid report ID");
        });

        it("Should prevent verifying already verified report", async function () {
            await travelSafety.connect(verifier).verifyReport(1, true);

            await expect(
                travelSafety.connect(verifier).verifyReport(1, false)
            ).to.be.revertedWith("Report already verified");
        });
    });

    describe("Digital ID Verification", function () {
        beforeEach(async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
        });

        it("Should verify digital ID successfully", async function () {
            const verificationLevel = 2; // Standard verification

            const tx = await travelSafety.connect(verifier).verifyDigitalID(1, verificationLevel);

            await expect(tx)
                .to.emit(travelSafety, "DigitalIDVerified")
                .withArgs(1, verifier.address, verificationLevel, await time.latest());

            const digitalId = await travelSafety.digitalIds(1);
            expect(digitalId.verificationLevel).to.equal(verificationLevel);
            expect(digitalId.verifiedBy).to.equal(verifier.address);
        });

        it("Should prevent verifying with invalid level", async function () {
            await expect(
                travelSafety.connect(verifier).verifyDigitalID(1, 0)
            ).to.be.revertedWith("Invalid verification level");

            await expect(
                travelSafety.connect(verifier).verifyDigitalID(1, 4)
            ).to.be.revertedWith("Invalid verification level");
        });

        it("Should prevent unauthorized user from verifying digital ID", async function () {
            await expect(
                travelSafety.connect(unauthorizedUser).verifyDigitalID(1, 2)
            ).to.be.revertedWith("Not authorized verifier");
        });
    });

    describe("Verifier Management", function () {
        it("Should add new verifier successfully", async function () {
            const newVerifier = unauthorizedUser.address;

            const tx = await travelSafety.connect(owner).addVerifier(newVerifier);

            await expect(tx)
                .to.emit(travelSafety, "VerifierAdded")
                .withArgs(newVerifier);

            expect(await travelSafety.isVerifier(newVerifier)).to.be.true;
        });

        it("Should remove verifier successfully", async function () {
            const tx = await travelSafety.connect(owner).removeVerifier(verifier.address);

            await expect(tx)
                .to.emit(travelSafety, "VerifierRemoved")
                .withArgs(verifier.address);

            expect(await travelSafety.isVerifier(verifier.address)).to.be.false;
        });

        it("Should prevent adding invalid verifier address", async function () {
            await expect(
                travelSafety.connect(owner).addVerifier(ethers.ZeroAddress)
            ).to.be.revertedWith("Invalid verifier address");
        });

        it("Should prevent adding existing verifier", async function () {
            await expect(
                travelSafety.connect(owner).addVerifier(verifier.address)
            ).to.be.revertedWith("Already a verifier");
        });

        it("Should prevent removing non-verifier", async function () {
            await expect(
                travelSafety.connect(owner).removeVerifier(unauthorizedUser.address)
            ).to.be.revertedWith("Not a verifier");
        });

        it("Should prevent removing owner as verifier", async function () {
            await expect(
                travelSafety.connect(owner).removeVerifier(owner.address)
            ).to.be.revertedWith("Cannot remove owner");
        });

        it("Should prevent non-owner from managing verifiers", async function () {
            await expect(
                travelSafety.connect(unauthorizedUser).addVerifier(tourist1.address)
            ).to.be.revertedWith("Ownable: caller is not the owner");

            await expect(
                travelSafety.connect(unauthorizedUser).removeVerifier(verifier.address)
            ).to.be.revertedWith("Ownable: caller is not the owner");
        });
    });

    describe("Emergency Functions", function () {
        beforeEach(async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
        });

        it("Should deactivate digital ID successfully", async function () {
            await travelSafety.connect(owner).deactivateDigitalID(1);

            const digitalId = await travelSafety.digitalIds(1);
            expect(digitalId.isActive).to.be.false;

            // Should prevent operations on deactivated ID
            await expect(
                travelSafety.connect(tourist1).submitReport(1, sampleReportHash, "theft", "Delhi")
            ).to.be.revertedWith("Digital ID is inactive");
        });

        it("Should pause and unpause contract", async function () {
            await travelSafety.connect(owner).pause();

            await expect(
                travelSafety.connect(tourist2).createDigitalID(sampleDIDHash)
            ).to.be.revertedWith("Pausable: paused");

            await travelSafety.connect(owner).unpause();

            // Should work after unpause
            await expect(
                travelSafety.connect(tourist2).createDigitalID(sampleDIDHash + "2")
            ).to.not.be.reverted;
        });
    });

    describe("View Functions", function () {
        beforeEach(async function () {
            await travelSafety.connect(tourist1).createDigitalID(sampleDIDHash);
            await travelSafety.connect(tourist2).createDigitalID(sampleDIDHash + "2");
            await travelSafety.connect(tourist1).submitReport(1, sampleReportHash, "theft", "Delhi");
            await travelSafety.connect(tourist1).submitReport(1, sampleReportHash2, "fraud", "Mumbai");
        });

        it("Should return correct total counts", async function () {
            expect(await travelSafety.getTotalDigitalIds()).to.equal(2);
            expect(await travelSafety.getTotalReports()).to.equal(2);
        });

        it("Should return correct reports for digital ID", async function () {
            const reports = await travelSafety.getReportsForDigitalId(1);
            expect(reports).to.have.lengthOf(2);
            expect(reports[0]).to.equal(1);
            expect(reports[1]).to.equal(2);

            const emptyReports = await travelSafety.getReportsForDigitalId(2);
            expect(emptyReports).to.have.lengthOf(0);
        });

        it("Should return correct digital ID by wallet", async function () {
            expect(await travelSafety.getDigitalIdByWallet(tourist1.address)).to.equal(1);
            expect(await travelSafety.getDigitalIdByWallet(tourist2.address)).to.equal(2);
            expect(await travelSafety.getDigitalIdByWallet(unauthorizedUser.address)).to.equal(0);
        });
    });
});
