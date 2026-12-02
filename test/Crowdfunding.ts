import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();
const { loadFixture, time } = networkHelpers;

const ONE_DAY = 24 * 60 * 60;
const eth = (v: string) => ethers.parseEther(v);

// Fase hasil phaseOf()
const Phase = { Open: 0n, Funded: 1n, Withdrawn: 2n, Failed: 3n };
// Status tersimpan
const Status = { Active: 0n, Withdrawn: 1n, Failed: 2n };

async function deployFixture() {
  const [creator, beneficiary, ops, donorA, donorB, stranger] = await ethers.getSigners();
  const crowdfunding = await ethers.deployContract("Crowdfunding");
  return { crowdfunding, creator, beneficiary, ops, donorA, donorB, stranger };
}

/** Kampanye #1: target 2 ETH, biaya 5% (500 bps), tenggat 7 hari. */
async function campaignFixture() {
  const base = await deployFixture();
  const deadline = BigInt((await time.latest()) + 7 * ONE_DAY);
  await base.crowdfunding
    .connect(base.creator)
    .createCampaign(
      base.beneficiary.address,
      base.ops.address,
      500,
      eth("2"),
      deadline,
      "Air bersih Desa Cikampek",
      "Pengadaan pompa dan tandon air.",
    );
  return { ...base, deadline, id: 1n };
}

describe("Crowdfunding", function () {
  describe("createCampaign", function () {
    it("UT-01 membuat kampanye dengan parameter valid", async function () {
      const { crowdfunding, creator, beneficiary, ops } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + 30 * ONE_DAY);

      await expect(
        crowdfunding
          .connect(creator)
          .createCampaign(beneficiary.address, ops.address, 1000, eth("1.5"), deadline, "Judul", "Deskripsi"),
      )
        .to.emit(crowdfunding, "CampaignCreated")
        .withArgs(1n, creator.address, beneficiary.address, ops.address, 1000, eth("1.5"), deadline, "Judul");

      const c = await crowdfunding.getCampaign(1n);
      expect(c.creator).to.equal(creator.address);
      expect(c.beneficiary).to.equal(beneficiary.address);
      expect(c.opsWallet).to.equal(ops.address);
      expect(c.feeBps).to.equal(1000n);
      expect(c.target).to.equal(eth("1.5"));
      expect(c.raised).to.equal(0n);
      expect(c.status).to.equal(Status.Active);
      expect(c.title).to.equal("Judul");
      expect(await crowdfunding.campaignCount()).to.equal(1n);
      expect(await crowdfunding.phaseOf(1n)).to.equal(Phase.Open);
    });

    it("UT-02 menolak target 0", async function () {
      const { crowdfunding, beneficiary, ops } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ops.address, 0, 0n, deadline, "Judul", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidTarget");
    });

    it("UT-03 menolak tenggat di masa lalu atau tepat saat ini", async function () {
      const { crowdfunding, beneficiary, ops } = await loadFixture(deployFixture);
      const now = BigInt(await time.latest());
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ops.address, 0, eth("1"), now - 1n, "Judul", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidDeadline");
      // batas: tenggat sama dengan timestamp blok berikutnya juga ditolak
      await time.setNextBlockTimestamp(now + 10n);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ops.address, 0, eth("1"), now + 10n, "Judul", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidDeadline");
    });

    it("UT-03b menolak tenggat lebih dari 365 hari", async function () {
      const { crowdfunding, beneficiary, ops } = await loadFixture(deployFixture);
      const now = BigInt(await time.latest());
      await time.setNextBlockTimestamp(now + 1n);
      await expect(
        crowdfunding.createCampaign(
          beneficiary.address, ops.address, 0, eth("1"), now + 1n + 365n * 86400n + 1n, "Judul", "",
        ),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidDeadline");
    });

    it("UT-04 menolak biaya operasional di atas 10% (1001 bps) dan menerima tepat 10%", async function () {
      const { crowdfunding, beneficiary, ops } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ops.address, 1001, eth("1"), deadline, "Judul", ""),
      )
        .to.be.revertedWithCustomError(crowdfunding, "FeeTooHigh")
        .withArgs(1001, 1000);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ops.address, 1000, eth("1"), deadline, "Judul", ""),
      ).to.emit(crowdfunding, "CampaignCreated");
    });

    it("UT-05 menolak alamat penerima manfaat nol", async function () {
      const { crowdfunding, ops } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await expect(
        crowdfunding.createCampaign(ethers.ZeroAddress, ops.address, 0, eth("1"), deadline, "Judul", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidBeneficiary");
    });

    it("UT-05b menolak biaya > 0 tanpa dompet operasional, dan mengabaikan dompet bila biaya 0", async function () {
      const { crowdfunding, beneficiary, ops } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ethers.ZeroAddress, 100, eth("1"), deadline, "Judul", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidOpsWallet");
      await crowdfunding.createCampaign(beneficiary.address, ops.address, 0, eth("1"), deadline, "Judul", "");
      expect((await crowdfunding.getCampaign(1n)).opsWallet).to.equal(ethers.ZeroAddress);
    });

    it("UT-05c memvalidasi panjang judul dan deskripsi", async function () {
      const { crowdfunding, beneficiary } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("1"), deadline, "", ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidTitle");
      await expect(
        crowdfunding.createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("1"), deadline, "a".repeat(81), ""),
      ).to.be.revertedWithCustomError(crowdfunding, "InvalidTitle");
      await expect(
        crowdfunding.createCampaign(
          beneficiary.address, ethers.ZeroAddress, 0, eth("1"), deadline, "Judul", "a".repeat(1001),
        ),
      ).to.be.revertedWithCustomError(crowdfunding, "DescriptionTooLong");
    });
  });

  describe("donate", function () {
    it("UT-06 donasi valid menambah raised dan kontribusi, memancarkan Donated", async function () {
      const { crowdfunding, donorA, donorB, id } = await loadFixture(campaignFixture);

      await expect(crowdfunding.connect(donorA).donate(id, { value: eth("0.5") }))
        .to.emit(crowdfunding, "Donated")
        .withArgs(id, donorA.address, eth("0.5"), eth("0.5"));
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.25") });
      await crowdfunding.connect(donorB).donate(id, { value: eth("1") });

      const c = await crowdfunding.getCampaign(id);
      expect(c.raised).to.equal(eth("1.75"));
      expect(await crowdfunding.contributionOf(id, donorA.address)).to.equal(eth("0.75"));
      expect(await crowdfunding.contributionOf(id, donorB.address)).to.equal(eth("1"));
      expect(await ethers.provider.getBalance(await crowdfunding.getAddress())).to.equal(eth("1.75"));
    });

    it("UT-07 menolak donasi 0 ETH", async function () {
      const { crowdfunding, donorA, id } = await loadFixture(campaignFixture);
      await expect(crowdfunding.connect(donorA).donate(id, { value: 0n })).to.be.revertedWithCustomError(
        crowdfunding,
        "ZeroDonation",
      );
    });

    it("UT-08 menerima donasi tepat pada tenggat dan menolak sesudahnya", async function () {
      const { crowdfunding, donorA, id, deadline } = await loadFixture(campaignFixture);
      await time.setNextBlockTimestamp(deadline);
      await expect(crowdfunding.connect(donorA).donate(id, { value: eth("0.1") })).to.emit(crowdfunding, "Donated");
      await expect(crowdfunding.connect(donorA).donate(id, { value: eth("0.1") })).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignEnded",
      );
    });

    it("UT-09 menolak donasi ke ID kampanye yang tidak ada", async function () {
      const { crowdfunding, donorA } = await loadFixture(campaignFixture);
      await expect(crowdfunding.connect(donorA).donate(99n, { value: eth("1") }))
        .to.be.revertedWithCustomError(crowdfunding, "CampaignNotFound")
        .withArgs(99n);
      await expect(crowdfunding.connect(donorA).donate(0n, { value: eth("1") })).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignNotFound",
      );
    });

    it("UT-08b donasi melebihi target tetap diterima sebelum tenggat dan fase menjadi Funded", async function () {
      const { crowdfunding, donorA, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      expect(await crowdfunding.phaseOf(id)).to.equal(Phase.Funded);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.3") });
      expect((await crowdfunding.getCampaign(id)).raised).to.equal(eth("2.3"));
    });
  });

  describe("withdraw", function () {
    it("UT-10 menolak pencairan oleh akun selain penggalang", async function () {
      const { crowdfunding, donorA, stranger, beneficiary, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      await expect(crowdfunding.connect(stranger).withdraw(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "NotCreator",
      );
      // penerima manfaat pun tidak dapat memicu pencairan
      await expect(crowdfunding.connect(beneficiary).withdraw(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "NotCreator",
      );
    });

    it("UT-11 menolak pencairan sebelum target tercapai", async function () {
      const { crowdfunding, creator, donorA, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("1.99") });
      await expect(crowdfunding.connect(creator).withdraw(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "TargetNotReached",
      );
    });

    it("UT-12 pencairan membagi dana: 95% ke penerima manfaat, 5% ke dompet operasional", async function () {
      const { crowdfunding, creator, beneficiary, ops, donorA, donorB, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("1.2") });
      await crowdfunding.connect(donorB).donate(id, { value: eth("0.8") });

      const [previewNet, previewFee] = await crowdfunding.previewSplit(id);
      expect(previewNet).to.equal(eth("1.9"));
      expect(previewFee).to.equal(eth("0.1"));

      const tx = crowdfunding.connect(creator).withdraw(id);
      await expect(tx)
        .to.emit(crowdfunding, "Withdrawn")
        .withArgs(id, beneficiary.address, eth("1.9"), ops.address, eth("0.1"));
      await expect(tx).to.changeEtherBalances(
        ethers,
        [beneficiary, ops, crowdfunding],
        [eth("1.9"), eth("0.1"), -eth("2")],
      );

      expect((await crowdfunding.getCampaign(id)).status).to.equal(Status.Withdrawn);
      expect(await crowdfunding.phaseOf(id)).to.equal(Phase.Withdrawn);
    });

    it("UT-12b pencairan dengan biaya 0% mengirim seluruh dana ke penerima manfaat", async function () {
      const { crowdfunding, creator, beneficiary, donorA } = await loadFixture(deployFixture);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await crowdfunding
        .connect(creator)
        .createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("1"), deadline, "Bencana", "");
      await crowdfunding.connect(donorA).donate(1n, { value: eth("1") });
      await expect(crowdfunding.connect(creator).withdraw(1n)).to.changeEtherBalances(
        ethers,
        [beneficiary, crowdfunding],
        [eth("1"), -eth("1")],
      );
    });

    it("UT-12c pencairan tetap boleh setelah tenggat bila target tercapai", async function () {
      const { crowdfunding, creator, donorA, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      await time.increaseTo(deadline + 1n);
      await expect(crowdfunding.connect(creator).withdraw(id)).to.emit(crowdfunding, "Withdrawn");
    });

    it("UT-13 menolak pencairan kedua kali", async function () {
      const { crowdfunding, creator, donorA, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      await crowdfunding.connect(creator).withdraw(id);
      await expect(crowdfunding.connect(creator).withdraw(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignNotActive",
      );
    });

    it("UT-18 menolak donasi setelah dana dicairkan", async function () {
      const { crowdfunding, creator, donorA, id } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      await crowdfunding.connect(creator).withdraw(id);
      await expect(crowdfunding.connect(donorA).donate(id, { value: eth("0.1") })).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignNotActive",
      );
    });

    it("UT-13b membatalkan seluruh pencairan bila penerima manfaat menolak ETH (TransferFailed)", async function () {
      const { crowdfunding, creator, donorA } = await loadFixture(deployFixture);
      const rejecting = await ethers.deployContract("RejectingReceiver");
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      await crowdfunding
        .connect(creator)
        .createCampaign(await rejecting.getAddress(), ethers.ZeroAddress, 0, eth("1"), deadline, "Uji", "");
      await crowdfunding.connect(donorA).donate(1n, { value: eth("1") });
      await expect(crowdfunding.connect(creator).withdraw(1n)).to.be.revertedWithCustomError(
        crowdfunding,
        "TransferFailed",
      );
      // status tidak berubah karena seluruh transaksi dibatalkan
      expect((await crowdfunding.getCampaign(1n)).status).to.equal(Status.Active);
    });
  });

  describe("refund", function () {
    it("UT-14 mengembalikan donasi dengan jumlah persis saat kampanye gagal", async function () {
      const { crowdfunding, donorA, donorB, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.7") });
      await crowdfunding.connect(donorB).donate(id, { value: eth("0.3") });
      await time.increaseTo(deadline + 1n);
      expect(await crowdfunding.phaseOf(id)).to.equal(Phase.Failed);

      const tx = crowdfunding.connect(donorA).refund(id);
      await expect(tx).to.emit(crowdfunding, "Refunded").withArgs(id, donorA.address, eth("0.7"));
      await expect(tx).to.changeEtherBalances(ethers, [donorA, crowdfunding], [eth("0.7"), -eth("0.7")]);

      const c = await crowdfunding.getCampaign(id);
      expect(c.status).to.equal(Status.Failed);
      expect(await crowdfunding.phaseOf(id)).to.equal(Phase.Failed);
      expect(c.refunded).to.equal(eth("0.7"));
      expect(c.raised).to.equal(eth("1")); // raised mencatat total historis
      expect(await crowdfunding.contributionOf(id, donorA.address)).to.equal(0n);

      // donatur kedua tetap bisa refund setelah status Failed
      await expect(crowdfunding.connect(donorB).refund(id)).to.changeEtherBalances(
        ethers,
        [donorB],
        [eth("0.3")],
      );
      expect(await ethers.provider.getBalance(await crowdfunding.getAddress())).to.equal(0n);
    });

    it("UT-15 menolak refund kedua kali", async function () {
      const { crowdfunding, donorA, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.5") });
      await time.increaseTo(deadline + 1n);
      await crowdfunding.connect(donorA).refund(id);
      await expect(crowdfunding.connect(donorA).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "NothingToRefund",
      );
    });

    it("UT-16 menolak refund saat target tercapai (sebelum maupun sesudah pencairan)", async function () {
      const { crowdfunding, creator, donorA, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("2") });
      await time.increaseTo(deadline + 1n);
      await expect(crowdfunding.connect(donorA).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "RefundNotAvailable",
      );
      await crowdfunding.connect(creator).withdraw(id);
      await expect(crowdfunding.connect(donorA).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "RefundNotAvailable",
      );
    });

    it("UT-16b menolak refund sebelum tenggat lewat (termasuk tepat pada tenggat)", async function () {
      const { crowdfunding, donorA, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.5") });
      await expect(crowdfunding.connect(donorA).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "RefundNotAvailable",
      );
      await time.setNextBlockTimestamp(deadline);
      await expect(crowdfunding.connect(donorA).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "RefundNotAvailable",
      );
    });

    it("UT-15b menolak refund dari akun yang tidak pernah berdonasi", async function () {
      const { crowdfunding, donorA, stranger, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.5") });
      await time.increaseTo(deadline + 1n);
      await expect(crowdfunding.connect(stranger).refund(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "NothingToRefund",
      );
    });

    it("UT-16c menolak pencairan setelah kampanye berstatus gagal", async function () {
      const { crowdfunding, creator, donorA, id, deadline } = await loadFixture(campaignFixture);
      await crowdfunding.connect(donorA).donate(id, { value: eth("0.5") });
      await time.increaseTo(deadline + 1n);
      await crowdfunding.connect(donorA).refund(id);
      await expect(crowdfunding.connect(creator).withdraw(id)).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignNotActive",
      );
    });
  });

  describe("keamanan", function () {
    it("UT-17a serangan reentrancy pada refund gagal; saldo kontrak tetap benar", async function () {
      const { crowdfunding, donorB, id, deadline } = await loadFixture(campaignFixture);
      const attacker = await ethers.deployContract("ReentrancyAttacker", [await crowdfunding.getAddress()]);
      await attacker.donate(id, { value: eth("0.5") });
      await crowdfunding.connect(donorB).donate(id, { value: eth("1") });
      await time.increaseTo(deadline + 1n);

      await attacker.attackRefund(id);

      expect(await attacker.reentryAttempts()).to.equal(1n);
      expect(await attacker.reentrySucceeded()).to.equal(false);
      // penyerang hanya menerima donasinya sendiri; dana donatur lain utuh
      expect(await ethers.provider.getBalance(await attacker.getAddress())).to.equal(eth("0.5"));
      expect(await ethers.provider.getBalance(await crowdfunding.getAddress())).to.equal(eth("1"));
      expect(await crowdfunding.contributionOf(id, donorB.address)).to.equal(eth("1"));
    });

    it("UT-17b serangan reentrancy pada withdraw gagal; dana kampanye lain utuh", async function () {
      const { crowdfunding, creator, beneficiary, donorA } = await loadFixture(deployFixture);
      const attacker = await ethers.deployContract("ReentrancyAttacker", [await crowdfunding.getAddress()]);
      const deadline = BigInt((await time.latest()) + ONE_DAY);
      // kampanye #1 milik penyerang (pembuat sekaligus penerima manfaat)
      await attacker.createSelfCampaign(eth("1"), deadline);
      // kampanye #2 milik penggalang jujur, saldonya menjadi incaran
      await crowdfunding.connect(creator).createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("5"), deadline, "B", "");
      await crowdfunding.connect(donorA).donate(1n, { value: eth("1") });
      await crowdfunding.connect(donorA).donate(2n, { value: eth("3") });

      await attacker.attackWithdraw(1n);

      expect(await attacker.reentryAttempts()).to.equal(1n);
      expect(await attacker.reentrySucceeded()).to.equal(false);
      expect(await ethers.provider.getBalance(await attacker.getAddress())).to.equal(eth("1"));
      expect(await ethers.provider.getBalance(await crowdfunding.getAddress())).to.equal(eth("3"));
      expect((await crowdfunding.getCampaign(2n)).raised).to.equal(eth("3"));
    });

    it("UT-19 invarian: saldo kontrak = Σ(raised − refunded) kampanye yang belum dicairkan", async function () {
      const { crowdfunding, creator, beneficiary, donorA, donorB } = await loadFixture(deployFixture);
      const now = await time.latest();
      // tiga kampanye dengan nasib berbeda: dicairkan, gagal, masih aktif
      await crowdfunding.connect(creator).createCampaign(beneficiary.address, creator.address, 250, eth("1"), BigInt(now + ONE_DAY), "S", "");
      await crowdfunding.connect(creator).createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("9"), BigInt(now + ONE_DAY), "F", "");
      await crowdfunding.connect(creator).createCampaign(beneficiary.address, ethers.ZeroAddress, 0, eth("9"), BigInt(now + 10 * ONE_DAY), "A", "");

      const donations: Array<[bigint, typeof donorA, string]> = [
        [1n, donorA, "0.6"], [2n, donorB, "0.4"], [1n, donorB, "0.45"], [3n, donorA, "1.1"],
        [2n, donorA, "0.05"], [3n, donorB, "0.33"], [1n, donorA, "0.01"],
      ];
      for (const [id, who, amount] of donations) {
        await crowdfunding.connect(who).donate(id, { value: eth(amount) });
      }

      const checkInvariant = async () => {
        let expected = 0n;
        const count = await crowdfunding.campaignCount();
        for (let i = 1n; i <= count; i++) {
          const c = await crowdfunding.getCampaign(i);
          if (c.status !== Status.Withdrawn) expected += c.raised - c.refunded;
        }
        expect(await ethers.provider.getBalance(await crowdfunding.getAddress())).to.equal(expected);
      };

      await checkInvariant();
      await crowdfunding.connect(creator).withdraw(1n);
      await checkInvariant();
      await time.increaseTo(now + 2 * ONE_DAY);
      await crowdfunding.connect(donorB).refund(2n);
      await checkInvariant();
      await crowdfunding.connect(donorA).refund(2n);
      await checkInvariant();
    });
  });

  describe("fungsi baca", function () {
    it("UT-20 getCampaign, contributionOf, phaseOf, previewSplit menolak ID yang tidak ada", async function () {
      const { crowdfunding, donorA } = await loadFixture(deployFixture);
      await expect(crowdfunding.getCampaign(1n)).to.be.revertedWithCustomError(crowdfunding, "CampaignNotFound");
      await expect(crowdfunding.contributionOf(1n, donorA.address)).to.be.revertedWithCustomError(
        crowdfunding,
        "CampaignNotFound",
      );
      await expect(crowdfunding.phaseOf(1n)).to.be.revertedWithCustomError(crowdfunding, "CampaignNotFound");
      await expect(crowdfunding.previewSplit(1n)).to.be.revertedWithCustomError(crowdfunding, "CampaignNotFound");
    });
  });
});
