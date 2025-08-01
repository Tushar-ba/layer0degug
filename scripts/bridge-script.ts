// @ts-ignore
import { ethers } from 'hardhat';
import { SignerWithAddress } from '@nomiclabs/hardhat-ethers/signers';

async function main(): Promise<void> {
    // Configuration
    const AVALANCHE_DEPOSIT_OAPP = '0x14b2316249b7092b4C039e0151F55AAFC3f91ea5';
    const AVALANCHE_TOKEN = '0xe1b2a4A5ABdEF6B022719Dd9EA39a3c53f704F7c'; // MyOFT on Avalanche
    const ARBITRUM_EID = 40231; // ARBSEP_V2_TESTNET
    const AMOUNT = ethers.utils.parseEther('1'); // 1 token
    
    // Get signer
    const signers: SignerWithAddress[] = await ethers.getSigners();
    const signer = signers[0];
    const recipientAddress = signer.address; // Send to same address on destination
    
    // Contract instances
    const depositOApp = await ethers.getContractAt('DepositOApp', AVALANCHE_DEPOSIT_OAPP, signer);
    const token = await ethers.getContractAt('IERC20', AVALANCHE_TOKEN, signer);
    
    // Check token balance
    const balance = await token.balanceOf(signer.address);
    if (balance.lt(AMOUNT)) {
        throw new Error(`Insufficient balance. Have: ${ethers.utils.formatEther(balance)}, Need: ${ethers.utils.formatEther(AMOUNT)}`);
    }
    
    // Approve tokens
    const allowance = await token.allowance(signer.address, AVALANCHE_DEPOSIT_OAPP);
    if (allowance.lt(AMOUNT)) {
        const approveTx = await token.approve(AVALANCHE_DEPOSIT_OAPP, AMOUNT);
        await approveTx.wait();
    }
    
    // Quote the bridge
    const options = '0x'; // Empty options
    const payInLzToken = false;
    
    const fee = await depositOApp.quoteBridge(
        ARBITRUM_EID,
        recipientAddress,
        AMOUNT,
        options,
        payInLzToken
    );
    
    console.log(`Bridge fee: ${ethers.utils.formatEther(fee.nativeFee)} ETH`);
    
    // Execute bridge
    const bridgeTx = await depositOApp.bridge(
        ARBITRUM_EID,
        recipientAddress,
        AMOUNT,
        options,
        { value: fee.nativeFee }
    );
    
    console.log(`Bridge transaction hash: ${bridgeTx.hash}`);
    
    const receipt = await bridgeTx.wait();
    console.log(`Bridge completed in block: ${receipt.blockNumber}`);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});