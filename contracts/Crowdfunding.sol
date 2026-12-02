// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title Crowdfunding donasi terdesentralisasi (model all-or-nothing)
/// @notice Setiap kampanye punya target, tenggat, alamat penerima manfaat yang
///         terpisah dari pembuat kampanye, dan batas biaya operasional maksimal 10%.
///         Bila target tercapai, pembuat kampanye memicu pencairan: dana bersih
///         dikirim langsung ke penerima manfaat dan biaya operasional ke dompet
///         operasional. Bila tenggat lewat dan target tidak tercapai, setiap
///         donatur dapat menarik kembali donasinya.
/// @dev Data uang hanya disimpan di kontrak ini. Daftar donatur dibaca dari
///      event `Donated`, bukan dari array di storage, agar tidak ada perulangan
///      dengan biaya gas yang tidak terbatas.
contract Crowdfunding is ReentrancyGuard {
    // ---------------------------------------------------------------------
    // Konstanta aturan
    // ---------------------------------------------------------------------

    /// @notice Batas atas biaya operasional: 1.000 basis poin = 10%.
    uint16 public constant MAX_FEE_BPS = 1_000;
    uint16 private constant BPS_DENOMINATOR = 10_000;

    /// @notice Durasi kampanye paling lama sejak dibuat.
    uint64 public constant MAX_DURATION = 365 days;

    uint256 public constant MAX_TITLE_LENGTH = 80;
    uint256 public constant MAX_DESCRIPTION_LENGTH = 1_000;

    // ---------------------------------------------------------------------
    // Tipe data
    // ---------------------------------------------------------------------

    /// @notice Status yang disimpan. `Failed` baru ditulis saat refund pertama.
    enum Status {
        Active,
        Withdrawn,
        Failed
    }

    /// @notice Status yang dihitung dari waktu dan jumlah dana (untuk tampilan).
    enum Phase {
        Open, // menerima donasi, target belum tercapai
        Funded, // target tercapai, menunggu pencairan (donasi tetap boleh sampai tenggat)
        Withdrawn, // dana sudah dicairkan
        Failed // tenggat lewat dan target tidak tercapai: refund dibuka
    }

    struct Campaign {
        address creator; // penggalang dana
        address beneficiary; // penerima manfaat (menerima dana bersih)
        address opsWallet; // dompet biaya operasional
        uint16 feeBps; // biaya operasional, basis poin, maks 1.000
        Status status;
        uint64 deadline; // unix timestamp
        uint64 createdAt;
        uint256 target; // wei
        uint256 raised; // total donasi yang pernah masuk (wei)
        uint256 refunded; // total donasi yang sudah dikembalikan (wei)
        string title;
        string description;
    }

    // ---------------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------------

    uint256 public campaignCount;
    mapping(uint256 id => Campaign) private _campaigns;
    mapping(uint256 id => mapping(address donor => uint256 amount)) private _contributions;

    // ---------------------------------------------------------------------
    // Event (jejak transparansi yang dapat dibuka di Etherscan)
    // ---------------------------------------------------------------------

    event CampaignCreated(
        uint256 indexed id,
        address indexed creator,
        address indexed beneficiary,
        address opsWallet,
        uint16 feeBps,
        uint256 target,
        uint64 deadline,
        string title
    );
    event Donated(uint256 indexed id, address indexed donor, uint256 amount, uint256 raisedAfter);
    event Withdrawn(
        uint256 indexed id,
        address indexed beneficiary,
        uint256 netAmount,
        address opsWallet,
        uint256 feeAmount
    );
    event Refunded(uint256 indexed id, address indexed donor, uint256 amount);

    // ---------------------------------------------------------------------
    // Custom error
    // ---------------------------------------------------------------------

    error InvalidTarget();
    error InvalidDeadline();
    error InvalidBeneficiary();
    error InvalidOpsWallet();
    error FeeTooHigh(uint16 feeBps, uint16 maxFeeBps);
    error InvalidTitle();
    error DescriptionTooLong();
    error CampaignNotFound(uint256 id);
    error ZeroDonation();
    error CampaignEnded();
    error CampaignNotActive();
    error NotCreator();
    error TargetNotReached();
    error RefundNotAvailable();
    error NothingToRefund();
    error TransferFailed();

    // ---------------------------------------------------------------------
    // Modifier
    // ---------------------------------------------------------------------

    modifier exists(uint256 id) {
        if (id == 0 || id > campaignCount) revert CampaignNotFound(id);
        _;
    }

    // ---------------------------------------------------------------------
    // Fungsi yang mengubah state
    // ---------------------------------------------------------------------

    /// @notice Membuat kampanye baru. ID kampanye dimulai dari 1.
    /// @param beneficiary alamat penerima dana bersih (boleh sama dengan pembuat)
    /// @param opsWallet alamat penerima biaya operasional; wajib diisi bila feeBps > 0
    /// @param feeBps biaya operasional dalam basis poin (0 sampai 1.000)
    /// @param target target dana dalam wei
    /// @param deadline tenggat dalam unix timestamp
    function createCampaign(
        address beneficiary,
        address opsWallet,
        uint16 feeBps,
        uint256 target,
        uint64 deadline,
        string calldata title,
        string calldata description
    ) external returns (uint256 id) {
        if (target == 0) revert InvalidTarget();
        if (deadline <= block.timestamp || deadline > block.timestamp + MAX_DURATION) {
            revert InvalidDeadline();
        }
        if (beneficiary == address(0)) revert InvalidBeneficiary();
        if (feeBps > MAX_FEE_BPS) revert FeeTooHigh(feeBps, MAX_FEE_BPS);
        if (feeBps > 0 && opsWallet == address(0)) revert InvalidOpsWallet();
        uint256 titleLength = bytes(title).length;
        if (titleLength == 0 || titleLength > MAX_TITLE_LENGTH) revert InvalidTitle();
        if (bytes(description).length > MAX_DESCRIPTION_LENGTH) revert DescriptionTooLong();

        id = ++campaignCount;
        Campaign storage c = _campaigns[id];
        c.creator = msg.sender;
        c.beneficiary = beneficiary;
        c.opsWallet = feeBps == 0 ? address(0) : opsWallet;
        c.feeBps = feeBps;
        c.deadline = deadline;
        c.createdAt = uint64(block.timestamp);
        c.target = target;
        c.title = title;
        c.description = description;

        emit CampaignCreated(id, msg.sender, beneficiary, c.opsWallet, feeBps, target, deadline, title);
    }

    /// @notice Berdonasi ETH ke kampanye yang masih aktif dan belum lewat tenggat.
    function donate(uint256 id) external payable exists(id) {
        Campaign storage c = _campaigns[id];
        if (msg.value == 0) revert ZeroDonation();
        if (c.status != Status.Active) revert CampaignNotActive();
        if (block.timestamp > c.deadline) revert CampaignEnded();

        c.raised += msg.value;
        _contributions[id][msg.sender] += msg.value;

        emit Donated(id, msg.sender, msg.value, c.raised);
    }

    /// @notice Mencairkan dana setelah target tercapai. Hanya pembuat kampanye.
    /// @dev Pola checks-effects-interactions: status diubah sebelum transfer,
    ///      ditambah nonReentrant sebagai lapis kedua.
    function withdraw(uint256 id) external nonReentrant exists(id) {
        Campaign storage c = _campaigns[id];
        if (msg.sender != c.creator) revert NotCreator();
        if (c.status != Status.Active) revert CampaignNotActive();
        if (c.raised < c.target) revert TargetNotReached();

        // effects
        c.status = Status.Withdrawn;
        uint256 total = c.raised;
        uint256 fee = (total * c.feeBps) / BPS_DENOMINATOR;
        uint256 net = total - fee;

        // interactions
        _send(c.beneficiary, net);
        if (fee > 0) _send(c.opsWallet, fee);

        emit Withdrawn(id, c.beneficiary, net, c.opsWallet, fee);
    }

    /// @notice Mengembalikan donasi pemanggil bila kampanye gagal
    ///         (tenggat lewat dan target tidak tercapai). Sekali per donatur.
    function refund(uint256 id) external nonReentrant exists(id) {
        Campaign storage c = _campaigns[id];
        if (c.status == Status.Withdrawn) revert RefundNotAvailable();
        if (block.timestamp <= c.deadline || c.raised >= c.target) revert RefundNotAvailable();

        uint256 amount = _contributions[id][msg.sender];
        if (amount == 0) revert NothingToRefund();

        // effects
        _contributions[id][msg.sender] = 0;
        c.refunded += amount;
        if (c.status != Status.Failed) c.status = Status.Failed;

        // interaction
        _send(msg.sender, amount);

        emit Refunded(id, msg.sender, amount);
    }

    // ---------------------------------------------------------------------
    // Fungsi baca
    // ---------------------------------------------------------------------

    function getCampaign(uint256 id) external view exists(id) returns (Campaign memory) {
        return _campaigns[id];
    }

    function contributionOf(uint256 id, address donor) external view exists(id) returns (uint256) {
        return _contributions[id][donor];
    }

    /// @notice Fase kampanye saat ini, dihitung dari status, waktu, dan dana.
    function phaseOf(uint256 id) public view exists(id) returns (Phase) {
        Campaign storage c = _campaigns[id];
        if (c.status == Status.Withdrawn) return Phase.Withdrawn;
        if (c.status == Status.Failed) return Phase.Failed;
        if (c.raised >= c.target) return Phase.Funded;
        if (block.timestamp > c.deadline) return Phase.Failed;
        return Phase.Open;
    }

    /// @notice Pratinjau pembagian dana bila dicairkan sekarang.
    function previewSplit(uint256 id) external view exists(id) returns (uint256 net, uint256 fee) {
        Campaign storage c = _campaigns[id];
        fee = (c.raised * c.feeBps) / BPS_DENOMINATOR;
        net = c.raised - fee;
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _send(address to, uint256 amount) private {
        (bool ok, ) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
