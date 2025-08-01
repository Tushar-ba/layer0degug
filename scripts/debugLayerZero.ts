import { ethers } from "ethers";
import { vars } from "hardhat/config";
import { EndpointId } from '@layerzerolabs/lz-definitions';

async function main() {
    console.log("🔍 Debugging LayerZero configuration for DepositOApp...");
    
    // Get the private key from hardhat vars
    const privateKey = vars.get("ADMIN_PRIVATE_KEY");
    if (!privateKey) {
        throw new Error("ADMIN_PRIVATE_KEY not set in environment");
    }
    
    // Contract addresses
    const arbitrumDepositOApp = "0xa69f7aaA17979dAdDc3b4b7B9009105eE0Dda5b1";
    const avalancheDepositOApp = "0x14b2316249b7092b4C039e0151F55AAFC3f91ea5";
    const arbitrumMyOFT = "0x159437254fbe0Db7fa711895045C37A0FbD3FBae";
    const avalancheMyOFT = "0xe1b2a4A5ABdEF6B022719Dd9EA39a3c53f704F7c";
    
    // Endpoint IDs
    const ARBITRUM_EID = EndpointId.ARBSEP_V2_TESTNET; // 40231
    const AVALANCHE_EID = EndpointId.AVALANCHE_V2_TESTNET; // 40106
    
    // Set up providers
    const arbitrumProvider = new ethers.providers.JsonRpcProvider("https://sepolia-rollup.arbitrum.io/rpc");
    const avalancheProvider = new ethers.providers.JsonRpcProvider("https://avalanche-fuji.drpc.org");
    const arbitrumSigner = new ethers.Wallet(privateKey, arbitrumProvider);
    const avalancheSigner = new ethers.Wallet(privateKey, avalancheProvider);
    
    // LayerZero OApp interface for debugging
    const oappABI = [
        "function peers(uint32 _eid) external view returns (bytes32)",
        "function endpoint() external view returns (address)",
        "function oAppVersion() external view returns (uint64 senderVersion, uint64 receiverVersion)"
    ];
    
    // LayerZero Endpoint interface
    const endpointABI = [
        "function getConfig(address _oapp, address _lib, uint32 _eid, uint32 _configType) external view returns (bytes memory config)",
        "function getSendLibrary(address _sender, uint32 _dstEid) external view returns (address lib)",
        "function getReceiveLibrary(address _receiver, uint32 _srcEid) external view returns (address lib, bool isDefault)",
        "function isValidReceiveLibrary(address _receiver, uint32 _srcEid, address _actualReceiveLib) external view returns (bool)"
    ];
    
    console.log("📍 Contract Addresses:");
    console.log("Arbitrum DepositOApp:", arbitrumDepositOApp);
    console.log("Avalanche DepositOApp:", avalancheDepositOApp);
    console.log("Arbitrum MyOFT:", arbitrumMyOFT);
    console.log("Avalanche MyOFT:", avalancheMyOFT);
    console.log("");
    
    // 1. Check peer configurations
    console.log("1️⃣ Checking peer configurations...");
    
    const arbitrumDepositContract = new ethers.Contract(arbitrumDepositOApp, oappABI, arbitrumProvider);
    const avalancheDepositContract = new ethers.Contract(avalancheDepositOApp, oappABI, avalancheProvider);
    const arbitrumMyOFTContract = new ethers.Contract(arbitrumMyOFT, oappABI, arbitrumProvider);
    const avalancheMyOFTContract = new ethers.Contract(avalancheMyOFT, oappABI, avalancheProvider);
    
    try {
        const arbDepositPeer = await arbitrumDepositContract.peers(AVALANCHE_EID);
        const avalDepositPeer = await avalancheDepositContract.peers(ARBITRUM_EID);
        const arbOFTPeer = await arbitrumMyOFTContract.peers(AVALANCHE_EID);
        const avalOFTPeer = await avalancheMyOFTContract.peers(ARBITRUM_EID);
        
        console.log("✅ DepositOApp Peers:");
        console.log("  Arbitrum -> Avalanche:", arbDepositPeer);
        console.log("  Avalanche -> Arbitrum:", avalDepositPeer);
        console.log("✅ MyOFT Peers:");
        console.log("  Arbitrum -> Avalanche:", arbOFTPeer);
        console.log("  Avalanche -> Arbitrum:", avalOFTPeer);
    } catch (error) {
        console.log("❌ Error checking peers:", error.message);
    }
    
    // 2. Check endpoint addresses
    console.log("\n2️⃣ Checking LayerZero endpoint addresses...");
    
    try {
        const arbDepositEndpoint = await arbitrumDepositContract.endpoint();
        const avalDepositEndpoint = await avalancheDepositContract.endpoint();
        const arbOFTEndpoint = await arbitrumMyOFTContract.endpoint();
        const avalOFTEndpoint = await avalancheMyOFTContract.endpoint();
        
        console.log("DepositOApp Endpoints:");
        console.log("  Arbitrum:", arbDepositEndpoint);
        console.log("  Avalanche:", avalDepositEndpoint);
        console.log("MyOFT Endpoints:");
        console.log("  Arbitrum:", arbOFTEndpoint);
        console.log("  Avalanche:", avalOFTEndpoint);
        
        // Expected endpoints
        const expectedArbEndpoint = "0x6EDCE65403992e310A62460808c4b910D972f10f";
        const expectedAvalEndpoint = "0x6EDCE65403992e310A62460808c4b910D972f10f";
        
        if (arbDepositEndpoint.toLowerCase() === expectedArbEndpoint.toLowerCase() &&
            avalDepositEndpoint.toLowerCase() === expectedAvalEndpoint.toLowerCase()) {
            console.log("✅ Endpoints match expected values");
        } else {
            console.log("❌ Endpoint mismatch detected");
        }
    } catch (error) {
        console.log("❌ Error checking endpoints:", error.message);
    }
    
    // 3. Check send/receive libraries
    console.log("\n3️⃣ Checking send/receive libraries...");
    
    try {
        const arbEndpoint = new ethers.Contract("0x6EDCE65403992e310A62460808c4b910D972f10f", endpointABI, arbitrumProvider);
        const avalEndpoint = new ethers.Contract("0x6EDCE65403992e310A62460808c4b910D972f10f", endpointABI, avalancheProvider);
        
        // Check send libraries
        const arbDepositSendLib = await arbEndpoint.getSendLibrary(arbitrumDepositOApp, AVALANCHE_EID);
        const arbOFTSendLib = await arbEndpoint.getSendLibrary(arbitrumMyOFT, AVALANCHE_EID);
        
        console.log("Send Libraries (Arbitrum -> Avalanche):");
        console.log("  DepositOApp:", arbDepositSendLib);
        console.log("  MyOFT:", arbOFTSendLib);
        
        // Check receive libraries
        const [avalDepositReceiveLib, avalDepositIsDefault] = await avalEndpoint.getReceiveLibrary(avalancheDepositOApp, ARBITRUM_EID);
        const [avalOFTReceiveLib, avalOFTIsDefault] = await avalEndpoint.getReceiveLibrary(avalancheMyOFT, ARBITRUM_EID);
        
        console.log("Receive Libraries (Avalanche <- Arbitrum):");
        console.log("  DepositOApp:", avalDepositReceiveLib, "(default:", avalDepositIsDefault + ")");
        console.log("  MyOFT:", avalOFTReceiveLib, "(default:", avalOFTIsDefault + ")");
        
        if (arbDepositSendLib === arbOFTSendLib && avalDepositReceiveLib === avalOFTReceiveLib) {
            console.log("✅ Libraries match between DepositOApp and MyOFT");
        } else {
            console.log("❌ Library mismatch detected - this could be the issue!");
        }
        
    } catch (error) {
        console.log("❌ Error checking libraries:", error.message);
        console.log("Full error:", error);
    }
    
    // 4. Check OApp versions
    console.log("\n4️⃣ Checking OApp versions...");
    
    try {
        const [arbDepositSender, arbDepositReceiver] = await arbitrumDepositContract.oAppVersion();
        const [arbOFTSender, arbOFTReceiver] = await arbitrumMyOFTContract.oAppVersion();
        
        console.log("OApp Versions:");
        console.log("  DepositOApp - Sender:", arbDepositSender.toString(), "Receiver:", arbDepositReceiver.toString());
        console.log("  MyOFT - Sender:", arbOFTSender.toString(), "Receiver:", arbOFTReceiver.toString());
        
    } catch (error) {
        console.log("❌ Error checking OApp versions:", error.message);
    }
    
    // 5. Test a simple call that should work
    console.log("\n5️⃣ Testing basic contract functionality...");
    
    try {
        // Try to call a simple function to make sure contract is working
        const tokenAddress = await new ethers.Contract(arbitrumDepositOApp, [
            "function token() external view returns (address)"
        ], arbitrumProvider).token();
        
        console.log("✅ DepositOApp token address:", tokenAddress);
        
        // Check if this matches the MyOFT address (it should)
        if (tokenAddress.toLowerCase() === arbitrumMyOFT.toLowerCase()) {
            console.log("✅ DepositOApp is correctly linked to MyOFT token");
        } else {
            console.log("❌ DepositOApp token mismatch!");
        }
        
    } catch (error) {
        console.log("❌ Error checking basic functionality:", error.message);
    }
    
    console.log("\n🎯 Analysis complete. Check for any ❌ errors above to identify the configuration issue.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});