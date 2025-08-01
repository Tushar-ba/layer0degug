// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import "@layerzerolabs/oft-evm/contracts/interfaces/IOFT.sol";
import { OAppOptionsType3 } from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OAppOptionsType3.sol";
import { Origin, MessagingFee } from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";


contract DepositOApp is OApp, OAppOptionsType3 {
    // The ERC20 token this contract will manage.
    // This should be the same token contract address on both chains.
    IERC20 public immutable token;
    uint16 public constant SEND = 1;

    event TokensDeposited(
        address indexed from,
        uint256 amount
    );
    event TokensReleased(address indexed to, uint256 amount);

    constructor(
        address _endpoint,
        address _owner,
        address _token
    ) OApp(_endpoint, _owner) Ownable(_owner) {
        token = IERC20(_token);
    }

    /**
     * @notice Quotes the fee for bridging tokens to a destination chain.
     * @param _dstEid The destination chain's endpoint ID.
     * @param _toAddress The recipient's address on the destination chain.
     * @param _amount The amount of tokens to bridge.
     * @param _options The LayerZero execution options.
     * @param _payInLzToken A boolean indicating if the fee is paid in ZRO token.
     * @return fee The messaging fee structure.
     */
    function quoteBridge(
        uint32 _dstEid,
        address _toAddress,
        uint256 _amount,
        bytes calldata _options,
        bool _payInLzToken
    ) public view returns (MessagingFee memory fee) {
        // Encode the message payload to accurately quote the gas cost.

        bytes memory combinedOptions = combineOptions(_dstEid, SEND, _options);
        bytes memory message = abi.encode(_toAddress, _amount);
        fee = _quote(
            _dstEid,
            message,
            combinedOptions,
            _payInLzToken
        );
    }

    /**
     * @notice User deposits tokens and sends a message to release them on the destination chain.
     * @dev The user must first approve this contract to spend their tokens.
     * @param _dstEid The destination chain's endpoint ID.
     * @param _toAddress The recipient's address on the destination chain.
     * @param _amount The amount of tokens to deposit and bridge.
     * @param _options The LayerZero execution options (e.g., for gas airdrop).
     */
    function bridge(
        uint32 _dstEid,
        address _toAddress,
        uint256 _amount,
        bytes calldata _options
    ) external payable {
        require(_amount > 0, "Amount must be greater than zero");

        // 1. Pull the tokens from the user into this contract (locking them).
        IERC20(token).transferFrom(msg.sender, address(this), _amount);

        // 2. Prepare the cross-chain message payload.
        //    This payload contains the crucial information for the destination chain.
        bytes memory message = abi.encode(_toAddress, _amount);
        bytes memory combinedOptions = combineOptions(_dstEid, SEND, _options);

        // 3. Send the message via LayerZero.
        _lzSend(
            _dstEid,
            message,
            combinedOptions,
            MessagingFee(msg.value, 0), // Pay with native gas, not ZRO
            payable(msg.sender) // Refund excess gas to the caller
        );

        emit TokensDeposited(msg.sender, _amount);
    }

    /**
     * @dev Internal function called by the LayerZero endpoint when a message is received.
     */
    function _lzReceive(
        Origin calldata, // _origin is unused
        bytes32, // _guid is unused
        bytes calldata _message,
        address, // _executor is unused
        bytes calldata // _extraData is unused
    ) internal override {
        // 1. Decode the message payload to get the recipient and amount.
        (address to, uint256 amount) = abi.decode(
            _message,
            (address, uint256)
        );

        // 2. Execute the token release logic.
        _releaseTokens(to, amount);
    }

    /**
     * @dev Internal function to release tokens to the recipient.
     * @param _to The address to receive the tokens.
     * @param _amount The amount of tokens to send.
     */
    function _releaseTokens(address _to, uint256 _amount) internal {
        require(_to != address(0), "Invalid address");
        require(
            token.balanceOf(address(this)) >= _amount,
            "Insufficient funds to release"
        );

        // Transfer tokens from this contract's balance to the final recipient.
        token.transfer(_to, _amount);

        emit TokensReleased(_to, _amount);
    }
}