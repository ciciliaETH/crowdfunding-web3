// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

interface ICrowdfundingTarget {
    function donate(uint256 id) external payable;
    function refund(uint256 id) external;
    function withdraw(uint256 id) external;
    function createCampaign(
        address beneficiary,
        address opsWallet,
        uint16 feeBps,
        uint256 target,
        uint64 deadline,
        string calldata title,
        string calldata description
    ) external returns (uint256);
}

/// @notice Kontrak penyerang untuk uji UT-17. Hanya dipakai di pengujian.
/// @dev Saat menerima ETH dari refund/withdraw, kontrak ini mencoba memanggil
///      ulang fungsi yang sama untuk menguras saldo kontrak crowdfunding.
contract ReentrancyAttacker {
    ICrowdfundingTarget public immutable target;
    uint256 public campaignId;
    uint8 public mode; // 1 = serang refund, 2 = serang withdraw
    uint256 public reentryAttempts;
    bool public reentrySucceeded;

    constructor(address target_) {
        target = ICrowdfundingTarget(target_);
    }

    function donate(uint256 id) external payable {
        target.donate{value: msg.value}(id);
    }

    /// @dev Penyerang menjadi pembuat sekaligus penerima manfaat kampanyenya sendiri.
    function createSelfCampaign(uint256 targetAmount, uint64 deadline) external returns (uint256) {
        return target.createCampaign(address(this), address(0), 0, targetAmount, deadline, "Serangan", "");
    }

    function attackRefund(uint256 id) external {
        campaignId = id;
        mode = 1;
        target.refund(id);
    }

    function attackWithdraw(uint256 id) external {
        campaignId = id;
        mode = 2;
        target.withdraw(id);
    }

    receive() external payable {
        if (reentryAttempts == 0) {
            reentryAttempts = 1;
            bool ok;
            if (mode == 1) {
                (ok, ) = address(target).call(abi.encodeCall(ICrowdfundingTarget.refund, (campaignId)));
            } else if (mode == 2) {
                (ok, ) = address(target).call(abi.encodeCall(ICrowdfundingTarget.withdraw, (campaignId)));
            }
            reentrySucceeded = ok;
        }
    }
}

/// @notice Penerima yang selalu menolak ETH, untuk menguji cabang TransferFailed.
contract RejectingReceiver {
    receive() external payable {
        revert("tolak");
    }
}
