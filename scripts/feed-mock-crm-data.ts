import { PrismaClient, InquiryKind, InquiryStatus, RewardStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function findOrCreateUser(email: string, phone: string, name: string, role: any, passwordHash: string) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }] },
  });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: { name, passwordHash, role },
    });
  }
  return prisma.user.create({
    data: { email, phone, name, passwordHash, role },
  });
}

async function main() {
  console.log("🚀 Feeding rich CRM mock data into database...");

  // 1. Reset package seats to full capacity (12 seats)
  await prisma.package.updateMany({
    data: {
      seatsAvailable: 12,
      seatsTotal: 12,
    },
  });
  console.log("   ✓ Reset package seat inventory to 12 seats each");

  // 2. Ensure Super Admin
  const adminPasswordHash = await bcrypt.hash("changeme-in-production", 10);
  const superAdmin = await findOrCreateUser(
    "admin@onexdestiny.com",
    "+919999999999",
    "ONE-X Super Admin",
    "SUPER_ADMIN",
    adminPasswordHash
  );
  console.log("   ✓ Super Admin verified: admin@onexdestiny.com");

  // 3. Create Member Travellers
  const memberPasswordHash = await bcrypt.hash("Member@123", 10);
  const user1 = await findOrCreateUser(
    "aravind.sharma@gmail.com",
    "+919876543210",
    "Aravind Sharma",
    "MEMBER",
    memberPasswordHash
  );

  const user2 = await findOrCreateUser(
    "priya.nair@gmail.com",
    "+919811223344",
    "Priya Nair",
    "MEMBER",
    memberPasswordHash
  );

  const user3 = await findOrCreateUser(
    "kabir.kapoor@gmail.com",
    "+919822334455",
    "Kabir Kapoor",
    "MEMBER",
    memberPasswordHash
  );
  console.log("   ✓ Seeded 3 active Club Members");

  // 4. Create Scouts
  const scoutUser1 = await findOrCreateUser(
    "maya.verma@onexdestiny.com",
    "+919833445566",
    "Maya Verma",
    "SCOUT",
    memberPasswordHash
  );

  const scout1 = await prisma.scout.upsert({
    where: { userId: scoutUser1.id },
    update: {},
    create: {
      userId: scoutUser1.id,
      cohort: "COHORT-2026-ALPHA",
      totalReferrals: 12,
      totalConverted: 3,
    },
  });

  await prisma.referralLink.upsert({
    where: { code: "OXD-MAYA-2026" },
    update: {},
    create: {
      scoutId: scout1.id,
      code: "OXD-MAYA-2026",
    },
  });

  const scoutUser2 = await findOrCreateUser(
    "rohan.sen@onexdestiny.com",
    "+919844556677",
    "Rohan Sen",
    "SCOUT",
    memberPasswordHash
  );

  const scout2 = await prisma.scout.upsert({
    where: { userId: scoutUser2.id },
    update: {},
    create: {
      userId: scoutUser2.id,
      cohort: "COHORT-2026-BETA",
      totalReferrals: 18,
      totalConverted: 5,
    },
  });

  await prisma.referralLink.upsert({
    where: { code: "OXD-ROHAN-2026" },
    update: {},
    create: {
      scoutId: scout2.id,
      code: "OXD-ROHAN-2026",
    },
  });
  console.log("   ✓ Seeded 2 Scouts (OXD-MAYA-2026, OXD-ROHAN-2026)");

  // 5. Packages for Bookings
  const pkg1 = await prisma.package.findFirst({ where: { slug: { contains: "spiti" } } });
  const pkg2 = await prisma.package.findFirst({ where: { slug: { contains: "jaisalmer" } } });
  const pkg3 = await prisma.package.findFirst({ where: { slug: { contains: "varanasi" } } });
  const pkg4 = await prisma.package.findFirst({ where: { slug: { contains: "rann" } } });
  const pkg5 = await prisma.package.findFirst({ where: { slug: { contains: "udaipur" } } });

  if (pkg1 && pkg2 && pkg3 && pkg4 && pkg5) {
    // Booking 1: Confirmed
    await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00101" },
      update: {
        status: "CONFIRMED",
        cancelledAt: null,
      },
      create: {
        bookingNumber: "OXD-BK-2026-00101",
        userId: user1.id,
        packageId: pkg1.id,
        travellers: 2,
        leadName: "Aravind Sharma",
        leadEmail: user1.email,
        leadPhone: user1.phone || "+919876543210",
        totalAmount: 190000,
        status: "CONFIRMED",
        referralCode: "OXD-MAYA-2026",
        confirmedAt: new Date(),
      },
    });

    // Booking 2: Confirmed
    await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00102" },
      update: {},
      create: {
        bookingNumber: "OXD-BK-2026-00102",
        userId: user2.id,
        packageId: pkg2.id,
        travellers: 1,
        leadName: "Priya Nair",
        leadEmail: user2.email,
        leadPhone: user2.phone || "+919811223344",
        totalAmount: 75000,
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });

    // Booking 3: Payment Initiated
    await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00103" },
      update: {},
      create: {
        bookingNumber: "OXD-BK-2026-00103",
        userId: user3.id,
        packageId: pkg3.id,
        travellers: 2,
        leadName: "Kabir Kapoor",
        leadEmail: user3.email,
        leadPhone: user3.phone || "+919822334455",
        totalAmount: 150000,
        status: "PAYMENT_INITIATED",
        referralCode: "OXD-ROHAN-2026",
      },
    });

    // Booking 4: Pending
    await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00104" },
      update: {},
      create: {
        bookingNumber: "OXD-BK-2026-00104",
        userId: user1.id,
        packageId: pkg4.id,
        travellers: 4,
        leadName: "Aravind Sharma & Family",
        leadEmail: user1.email,
        leadPhone: user1.phone || "+919876543210",
        totalAmount: 320000,
        status: "PENDING",
      },
    });

    // Booking 5: Cancelled with historical refund
    const bk5 = await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00105" },
      update: {},
      create: {
        bookingNumber: "OXD-BK-2026-00105",
        userId: user2.id,
        packageId: pkg5.id,
        travellers: 1,
        leadName: "Priya Nair",
        leadEmail: user2.email,
        leadPhone: user2.phone || "+919811223344",
        totalAmount: 85000,
        status: "CANCELLED",
        cancelledAt: new Date(),
      },
    });

    // Booking 6: Dedicated Refund Testing Booking (Confirmed, ₹1,20,000)
    const bk6 = await prisma.booking.upsert({
      where: { bookingNumber: "OXD-BK-2026-00106" },
      update: {
        status: "CONFIRMED",
        cancelledAt: null,
      },
      create: {
        bookingNumber: "OXD-BK-2026-00106",
        userId: user3.id,
        packageId: pkg1.id,
        travellers: 2,
        leadName: "Kabir Kapoor",
        leadEmail: user3.email,
        leadPhone: user3.phone || "+919822334455",
        totalAmount: 120000,
        status: "CONFIRMED",
        confirmedAt: new Date(),
      },
    });

    // Seed Payments for Confirmed Bookings
    const bk1 = await prisma.booking.findUnique({ where: { bookingNumber: "OXD-BK-2026-00101" } });
    if (bk1) {
      await prisma.payment.upsert({
        where: { gatewayOrderId: "order_rzp_00101" },
        update: {
          status: "CAPTURED",
          refundId: null,
          refundedAt: null,
        },
        create: {
          bookingId: bk1.id,
          amount: 190000,
          currency: "INR",
          status: "CAPTURED",
          gatewayOrderId: "order_rzp_00101",
          gatewayPaymentId: "pay_rzp_00101",
          paymentMethod: "upi",
          eventLog: [
            { event: "payment.captured", amount: 190000, timestamp: new Date().toISOString() },
          ],
        },
      });
    }

    const bk2 = await prisma.booking.findUnique({ where: { bookingNumber: "OXD-BK-2026-00102" } });
    if (bk2) {
      await prisma.payment.upsert({
        where: { gatewayOrderId: "order_rzp_00102" },
        update: {
          status: "CAPTURED",
          refundId: null,
          refundedAt: null,
        },
        create: {
          bookingId: bk2.id,
          amount: 75000,
          currency: "INR",
          status: "CAPTURED",
          gatewayOrderId: "order_rzp_00102",
          gatewayPaymentId: "pay_rzp_00102",
          paymentMethod: "card",
          eventLog: [
            { event: "payment.captured", amount: 75000, timestamp: new Date().toISOString() },
          ],
        },
      });
    }

    // Payment for Booking 6 (Dedicated Refund Testing)
    if (bk6) {
      const p6 = await prisma.payment.findUnique({ where: { gatewayOrderId: "order_rzp_00106" } });
      if (p6) {
        await prisma.refund.deleteMany({ where: { paymentId: p6.id } });
      }

      await prisma.payment.upsert({
        where: { gatewayOrderId: "order_rzp_00106" },
        update: {
          status: "CAPTURED",
          refundId: null,
          refundedAt: null,
        },
        create: {
          bookingId: bk6.id,
          amount: 120000,
          currency: "INR",
          status: "CAPTURED",
          gatewayOrderId: "order_rzp_00106",
          gatewayPaymentId: "pay_rzp_00106",
          paymentMethod: "upi",
          eventLog: [
            { event: "payment.captured", amount: 120000, timestamp: new Date().toISOString() },
          ],
        },
      });
    }

    // Seed a historical refund for Booking 5
    if (bk5) {
      const p5 = await prisma.payment.upsert({
        where: { gatewayOrderId: "order_rzp_00105" },
        update: {},
        create: {
          bookingId: bk5.id,
          amount: 85000,
          currency: "INR",
          status: "REFUNDED",
          gatewayOrderId: "order_rzp_00105",
          gatewayPaymentId: "pay_rzp_00105",
          refundId: "rfnd_rzp_mock_00105",
          refundedAt: new Date(),
          paymentMethod: "netbanking",
        },
      });

      await prisma.refund.upsert({
        where: { refundNumber: "OXD-RF-2026-00105" },
        update: {},
        create: {
          refundNumber: "OXD-RF-2026-00105",
          gatewayRefundId: "rfnd_rzp_mock_00105",
          paymentId: p5.id,
          bookingId: bk5.id,
          amount: 85000,
          currency: "INR",
          status: "PROCESSED",
          speed: "optimum",
          speedProcessed: "instant",
          arn: "ARN998877665544",
          reason: "FORCE_MAJEURE",
          policyApplied: "Special Circumstance / 100% Operator Waiver",
          deductionAmount: 0,
          seatsRestored: 1,
          initiatedBy: superAdmin.id,
          adminNotes: "Full refund issued due to unseasonal snowfall blocking the high mountain pass.",
          processedAt: new Date(),
        },
      });
    }

    console.log("   ✓ Seeded 5 Bookings, 3 Payments, and historical Refund record");
  }

  // 6. Inquiries
  const sampleInquiries = [
    {
      name: "Aditi Rao",
      phone: "+919855667788",
      email: "aditi.rao@gmail.com",
      kind: InquiryKind.LEAD,
      status: InquiryStatus.NEW,
      payload: {
        source: "club_invitation",
        city: "delhi",
        destinationWishlist: "Spiti & High Passes",
        travelStyle: "Slow & Deliberate",
        whatsapp: "+919855667788",
      },
    },
    {
      name: "Vikram Mehta",
      phone: "+919866778899",
      email: "vikram.mehta@yahoo.com",
      kind: InquiryKind.TRIP,
      status: InquiryStatus.CONTACTED,
      payload: {
        source: "tour_inquiry",
        city: "mumbai",
        circuit: "Jaisalmer: Desert Nights",
        month: "December 2026",
        notes: "Interested in suite upgrade at Patwon haveli",
      },
    },
    {
      name: "Ananya Roy",
      phone: "+919877889900",
      email: "ananya.roy@outlook.com",
      kind: InquiryKind.LEAD,
      status: InquiryStatus.APPROVED,
      payload: {
        source: "club_invitation",
        city: "kolkata",
        destinationWishlist: "Meghalaya Cloud Forest",
        travelStyle: "Active & High Elevation",
      },
    },
    {
      name: "Siddharth Rao",
      phone: "+919888990011",
      email: "sid.rao@gmail.com",
      kind: InquiryKind.LEAD,
      status: InquiryStatus.APPROVED,
      referralCode: "OXD-MAYA-2026",
      payload: {
        source: "scout_referral",
        city: "bengaluru",
        destinationWishlist: "Varanasi River & Ritual",
      },
    },
    {
      name: "Boutique Heritage Estates",
      phone: "+919899001122",
      email: "contact@heritage-stays.in",
      kind: InquiryKind.PARTNER,
      status: InquiryStatus.ARCHIVED,
      payload: {
        source: "partner_application",
        propertyType: "Heritage Haveli",
        city: "jaipur",
        keys: 18,
      },
    },
  ];

  for (const inq of sampleInquiries) {
    const existing = await prisma.inquiry.findFirst({ where: { phone: inq.phone } });
    if (!existing) {
      await prisma.inquiry.create({
        data: inq,
      });
    }
  }
  console.log("   ✓ Seeded 5 Inquiries across CRM pipeline stages");

  // 7. Explorer Submissions
  const explorers = [
    {
      fullName: "Rhea Singhania",
      email: "rhea.singhania@gmail.com",
      rawPhone: "+919911223344",
      normalizedPhone: "+919911223344",
      dreamDestination: "Spiti High Desert",
      wishlistDestinations: ["Spiti", "Meghalaya", "Zanskar"],
      passSerial: "OXD-RJ-749182",
    },
    {
      fullName: "Dev Patel",
      email: "dev.patel@gmail.com",
      rawPhone: "+919922334455",
      normalizedPhone: "+919922334455",
      dreamDestination: "White Rann of Kutch",
      wishlistDestinations: ["Jaisalmer", "Kutch White Rann"],
      passSerial: "OXD-GJ-819203",
    },
  ];

  for (const exp of explorers) {
    await prisma.explorerSubmission.upsert({
      where: {
        unique_phone_per_campaign: {
          normalizedPhone: exp.normalizedPhone,
          campaignId: "founding-explorer-2026",
        },
      },
      update: {},
      create: exp,
    });
  }
  console.log("   ✓ Seeded Explorer profile applications");

  // 8. Support Tickets
  const ticket1 = await prisma.ticket.upsert({
    where: { ticketNumber: "OXD-TK-2026-1001" },
    update: {},
    create: {
      ticketNumber: "OXD-TK-2026-1001",
      userId: user1.id,
      customerName: "Aravind Sharma",
      customerEmail: user1.email,
      customerPhone: user1.phone,
      subject: "Dietary preferences & vehicle transit for Spiti circuit",
      category: "BOOKING_MODIFICATION",
      priority: "HIGH",
      status: "OPEN",
    },
  });

  const ticket2 = await prisma.ticket.upsert({
    where: { ticketNumber: "OXD-TK-2026-1002" },
    update: {},
    create: {
      ticketNumber: "OXD-TK-2026-1002",
      userId: user2.id,
      customerName: "Priya Nair",
      customerEmail: user2.email,
      customerPhone: user2.phone,
      subject: "Delivery address for Milled Brass Bag Tag",
      category: "GENERAL_CONCIERGE",
      priority: "MEDIUM",
      status: "RESOLVED",
    },
  });
  console.log("   ✓ Seeded Support Desk tickets");

  console.log("✨ CRM Mock Feeding complete!\n");
}

main()
  .catch((e) => {
    console.error("Error seeding mock data:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
