const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting Smart Tourist Safety blockchain deployment...");

  // Get the deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📝 Deploying contracts with account:", deployer.address);

  // Check account balance
  const balance = await deployer.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", ethers.formatEther(balance), "ETH");

  console.log("\n=== Deploying TravelSafetyIdentity Contract ===");

  // Deploy TravelSafetyIdentity contract
  const TravelSafetyIdentity = await ethers.getContractFactory("TravelSafetyIdentity");
  const identityContract = await TravelSafetyIdentity.deploy();
  await identityContract.waitForDeployment();

  const identityAddress = await identityContract.getAddress();
  console.log("✅ TravelSafetyIdentity deployed to:", identityAddress);

  console.log("\n=== Deploying SmartTourismPlatform Contract ===");

  // Deploy SmartTourismPlatform contract
  const SmartTourismPlatform = await ethers.getContractFactory("SmartTourismPlatform");
  const tourismContract = await SmartTourismPlatform.deploy(identityAddress);
  await tourismContract.waitForDeployment();

  const tourismAddress = await tourismContract.getAddress();
  console.log("✅ SmartTourismPlatform deployed to:", tourismAddress);

  console.log("\n=== Setting up initial roles and permissions ===");

  // Grant roles to deployer (for testing purposes)
  const VERIFIER_ROLE = await identityContract.VERIFIER_ROLE();
  const AUTHORITY_ROLE = await identityContract.AUTHORITY_ROLE();
  const EMERGENCY_ROLE = await identityContract.EMERGENCY_ROLE();

  await identityContract.grantRole(VERIFIER_ROLE, deployer.address);
  await identityContract.grantRole(AUTHORITY_ROLE, deployer.address);
  await identityContract.grantRole(EMERGENCY_ROLE, deployer.address);

  console.log("✅ Granted VERIFIER_ROLE to deployer");
  console.log("✅ Granted AUTHORITY_ROLE to deployer");
  console.log("✅ Granted EMERGENCY_ROLE to deployer");

  // Grant tourism platform roles
  const TOURISM_AUTHORITY_ROLE = await tourismContract.TOURISM_AUTHORITY_ROLE();
  const SERVICE_PROVIDER_ROLE = await tourismContract.SERVICE_PROVIDER_ROLE();
  const CERTIFICATION_ROLE = await tourismContract.CERTIFICATION_ROLE();

  await tourismContract.grantRole(TOURISM_AUTHORITY_ROLE, deployer.address);
  await tourismContract.grantRole(SERVICE_PROVIDER_ROLE, deployer.address);
  await tourismContract.grantRole(CERTIFICATION_ROLE, deployer.address);

  console.log("✅ Granted TOURISM_AUTHORITY_ROLE to deployer");
  console.log("✅ Granted SERVICE_PROVIDER_ROLE to deployer");
  console.log("✅ Granted CERTIFICATION_ROLE to deployer");

  console.log("\n=== Creating test data ===");

  try {
    // Create a test tourism zone
    await tourismContract.createTourismZone(
      "Central Tourist District",
      "28.6139,77.2090", // Delhi coordinates
      2, // Medium risk level
      ["Police Station", "Medical Center", "Tourist Information"],
      1000 // Max capacity
    );
    console.log("✅ Created test tourism zone");

    // Register a test service provider
    await tourismContract.registerServiceProvider(
      0, // Hotel
      "Test Hotel",
      "New Delhi, India",
      "QmTestCertificationHash123",
      ["Hotel License", "Fire Safety Certificate"]
    );
    console.log("✅ Registered test service provider");

    // Verify the service provider
    await tourismContract.verifyServiceProvider(1);
    console.log("✅ Verified test service provider");

  } catch (error) {
    console.log("⚠️  Warning: Could not create test data:", error.message);
  }

  console.log("\n=== Deployment Summary ===");
  console.log(`TravelSafetyIdentity: ${identityAddress}`);
  console.log(`SmartTourismPlatform: ${tourismAddress}`);
  console.log(`Network: ${await ethers.provider.getNetwork().then(n => n.name)}`);
  console.log(`Deployer: ${deployer.address}`);

  // Save deployment addresses to a file
  const fs = require('fs');
  const deploymentInfo = {
    network: await ethers.provider.getNetwork().then(n => n.name),
    chainId: await ethers.provider.getNetwork().then(n => n.chainId),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      TravelSafetyIdentity: {
        address: identityAddress,
        abi: "TravelSafetyIdentity.json"
      },
      SmartTourismPlatform: {
        address: tourismAddress,
        abi: "SmartTourismPlatform.json"
      }
    }
  };

  fs.writeFileSync(
    'deployment-info.json',
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("✅ Deployment information saved to deployment-info.json");

  // Create environment file template
  const envTemplate = `
# Blockchain Service Environment Variables

# Contract Addresses
IDENTITY_CONTRACT_ADDRESS=${identityAddress}
TOURISM_CONTRACT_ADDRESS=${tourismAddress}

# Network Configuration
ETHEREUM_NETWORK=${await ethers.provider.getNetwork().then(n => n.name)}
ETHEREUM_RPC_URL=http://127.0.0.1:8545
PRIVATE_KEY=${process.env.PRIVATE_KEY || "your-private-key-here"}

# Contract Configuration
GAS_LIMIT=3000000
GAS_PRICE=20000000000

# API Configuration
PORT=3002
NODE_ENV=development

# Database
DATABASE_URL="postgresql://sts_user:sts_password@localhost:5432/smart_tourist_safety"

# JWT Configuration
JWT_SECRET="your-jwt-secret-change-in-production"

# CORS Origins
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"

# Hyperledger Fabric Configuration
FABRIC_CHANNEL=mychannel
FABRIC_USER=user1
`;

  fs.writeFileSync('.env.deployment', envTemplate);
  console.log("✅ Environment template saved to .env.deployment");

  console.log("\n🎉 Deployment completed successfully!");
  console.log("\n📋 Next steps:");
  console.log("1. Copy .env.deployment to .env and update the values");
  console.log("2. Start the blockchain API server: npm run dev");
  console.log("3. Update other services with the new contract addresses");
  console.log("4. Test the deployment with the provided test scripts");
}

// Run the deployment
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
