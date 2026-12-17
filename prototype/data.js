// Voltage Bids Auction Management Prototype — Data Store (v3: Multi-doc, 3rd-party links/photos, Status Matrix)
(function (global) {
  const STORAGE_KEY = "voltagebids_prototype_state_v6";

  function nowOffset(minutes) {
    return new Date(Date.now() + minutes * 60000).toISOString();
  }

  function buildInitialState() {
    return {
      activeUserId: null,
      currentScreen: "home",
      selectedAuctionId: 101,
      selectedRequestId: 301,
      selectedOrderId: 701,
      selectedDisputeId: 801,
      selectedUserId: 6,
      selectedTxnId: 9004,
      sidebarCollapsed: false,
      pendingIntent: null,
      navHistory: [],
      uiTabs: {
        myBids: "UPCOMING",
        myPurchases: "AWAITING_PAYMENT",
        productRequests: "ACTION_REQUIRED",
        myAuctions: "READY_TO_PUBLISH",
        salesDelivery: "READY_TO_DISPATCH",
        earnings: "OVERVIEW",
        profileKyc: "KYC",
        adminUsers: "PENDING_KYC",
        adminVerification: "NEW_REQUESTS",
        adminAuctions: "LIVE",
        adminOrders: "ALL",
        adminDisputes: "ALL",
        adminFinance: "PAYMENTS"
      },
      uiSearch: {},
      uiPages: {},
      wizardStep: 1,
      draftRequest: {
        title: "",
        brand: "",
        serial_number: "",
        category_id: 1,
        condition: "USED",
        description: "",
        address_id: 1,
        photos: ["front_photo.jpg", "detail_macro.jpg"],
        photo_previews: [],
        videos: ["walkaround_clip.mp4"],
        documents_list: [
          { doc_id: 1, doc_type: "Ownership Invoice", file_name: "original_invoice.pdf", size_label: "420 KB" },
          { doc_id: 2, doc_type: "Authenticity Certificate", file_name: "appraisal_certificate.pdf", size_label: "680 KB" }
        ],
        auction_type: "Open-bid",
        expected_price: 120000,
        base_price: 90000,
        reserve_price: 110000,
        entry_fee: 500,
        security_deposit_percentage: 10,
        buy_now_enabled: true,
        buy_now_price: 165000,
        minimum_bid_increment: 2000,
        maximum_bid_limit: 500000,
        payment_deadline_hours: 48,
        dispute_period_hours: 72,
        dispute_appeal_hours: 48,
        post_delivery_inspection_hours: 48,
        hold_settlement_during_inspection: false,
        anti_sniping_seconds: 30,
        extending_seconds: 120,
        proxy_bidding_enabled: true,
        anti_sniping_enabled: true,
        auto_price_reduction: false,
        price_reduction_percent: 5
      },

      platform_settings: {
        default_commission_percentage: 8.0,
        max_kyc_resubmissions: 3,
        max_product_resubmissions: 3,
        payment_deadline_hours: 48,
        dispute_period_hours: 72,
        dispute_appeal_hours: 48,
        post_delivery_inspection_hours: 48,
        hold_settlement_during_inspection: false,
        anti_sniping_seconds: 30,
        extending_seconds: 120,
        enable_proxy_bidding: true,
        enable_buy_now: true,
        enable_anti_sniping: true,
        min_registration_hours: 24,
        min_auction_duration_minutes: 30,
        max_auction_duration_days: 7,
        registration_close_minutes_before_start: 5,
        min_eligible_participants: 2,
        cancellation_cooldown_hours: 24,
        reauction_cooldown_hours: 24,
        max_reauction_attempts: 3,
        max_active_auctions_per_product: 1,
        allow_immediate_start: false,
        allow_join_after_start: false,
        allow_seller_live_cancel: false,
        allow_seller_self_bid: false,
        terms_policy:
          "Physical custody remains with the seller throughout verification and bidding until post-payment insured dispatch. Participants must hold approved KYC and register at least 5 minutes before the scheduled start time. Minimum eligible participants must join before start."
      },

      users: [
        {
          user_id: 1, username: "aarav_m", legal_first_name: "Aarav", legal_last_name: "Mehta",
          mobile_no: "+91 98201 11223", email: "aarav@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1991-04-12", occupation: "Horology Collector", profile_photo: "AM",
          account_holder_name: "Aarav Mehta", bank_account_reference: "HDFC••••4821", ifsc_code: "HDFC0000412",
          bank_verification_status: "VERIFIED", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "APPROVED"
        },
        {
          user_id: 2, username: "priya_s", legal_first_name: "Priya", legal_last_name: "Sharma",
          mobile_no: "+91 98111 44556", email: "priya@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1994-09-21", occupation: "Art Curator", profile_photo: "PS",
          account_holder_name: "Priya Sharma", bank_account_reference: "ICIC••••1190", ifsc_code: "ICIC0000190",
          bank_verification_status: "FAILED", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "REJECTED"
        },
        {
          user_id: 3, username: "rohan_p", legal_first_name: "Rohan", legal_last_name: "Patel",
          mobile_no: "+91 97250 77889", email: "rohan@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1996-01-18", occupation: "Architect", profile_photo: "RP",
          account_holder_name: "", bank_account_reference: "", ifsc_code: "",
          bank_verification_status: "PENDING", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "NOT_SUBMITTED"
        },
        {
          user_id: 4, username: "vikram_d", legal_first_name: "Vikram", legal_last_name: "Desai",
          mobile_no: "+91 98450 22334", email: "vikram@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1988-11-03", occupation: "Private Collector", profile_photo: "VD",
          account_holder_name: "Vikram Desai", bank_account_reference: "SBIN••••9044", ifsc_code: "SBIN0001120",
          bank_verification_status: "VERIFIED", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "APPROVED"
        },
        {
          user_id: 5, username: "neha_k", legal_first_name: "Neha", legal_last_name: "Kapoor",
          mobile_no: "+91 98330 55667", email: "neha@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1992-07-24", occupation: "Vintage Dealer", profile_photo: "NK",
          account_holder_name: "Neha Kapoor", bank_account_reference: "KOTK••••7721", ifsc_code: "KKBK0000631",
          bank_verification_status: "VERIFIED", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "APPROVED"
        },
        {
          user_id: 6, username: "kavya_n", legal_first_name: "Kavya", legal_last_name: "Nair",
          mobile_no: "+91 98950 33112", email: "kavya@voltagebids.demo", password_hash: "demo123", role: "USER",
          dob: "1993-03-10", occupation: "Philatelist", profile_photo: "KN",
          account_holder_name: "Kavya Nair", bank_account_reference: "AXIS••••8812", ifsc_code: "UTIB0000219",
          bank_verification_status: "PENDING", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "PENDING"
        },
        {
          user_id: 99, username: "admin_meera", legal_first_name: "Meera", legal_last_name: "Iyer",
          mobile_no: "+91 99000 00001", email: "admin@voltagebids.demo", password_hash: "admin123", role: "ADMIN",
          dob: "1985-06-15", occupation: "Platform Compliance Admin", profile_photo: "MI",
          account_holder_name: "Voltage Bids Escrow", bank_account_reference: "AXIS••••0001", ifsc_code: "UTIB0000001",
          bank_verification_status: "VERIFIED", email_verified: true, mobile_verified: true, status: "ACTIVE", kyc_status: "APPROVED"
        }
      ],

      addresses: [
        { address_id: 1, user_id: 1, address_line: "14 Marine Drive, Apt 6B", city: "Mumbai", state: "Maharashtra", country: "India", pincode: "400020", address_type: "HOME", is_default: true },
        { address_id: 2, user_id: 2, address_line: "22 Hauz Khas Village", city: "New Delhi", state: "Delhi", country: "India", pincode: "110016", address_type: "OFFICE", is_default: true },
        { address_id: 3, user_id: 3, address_line: "88 CG Road, Navrangpura", city: "Ahmedabad", state: "Gujarat", country: "India", pincode: "380009", address_type: "HOME", is_default: true },
        { address_id: 4, user_id: 4, address_line: "9 Indiranagar 100ft Rd", city: "Bengaluru", state: "Karnataka", country: "India", pincode: "560038", address_type: "HOME", is_default: true },
        { address_id: 5, user_id: 5, address_line: "41 Koregaon Park", city: "Pune", state: "Maharashtra", country: "India", pincode: "411001", address_type: "HOME", is_default: true },
        { address_id: 6, user_id: 6, address_line: "12 MG Road, Ernakulam", city: "Kochi", state: "Kerala", country: "India", pincode: "682016", address_type: "HOME", is_default: true }
      ],

      kyc_requests: [
        {
          kyc_id: 1001, user_id: 1,
          kyc_documents: { id_proof: "PAN_Aarav.pdf", address_proof: "Passport_Aarav.pdf", selfie: "Selfie_Aarav.jpg" },
          personal_details: { full_name: "Aarav Mehta", dob: "1991-04-12", pan: "ABCDE1234F" },
          remaining_resubmissions: 3, submission_history: [{ version: 1, submitted_at: nowOffset(-10000), status: "APPROVED" }],
          status: "APPROVED", admin_remarks: "All documents and bank account verified.", reviewed_by: 99, submitted_at: nowOffset(-10000), reviewed_at: nowOffset(-9800)
        },
        {
          kyc_id: 1002, user_id: 2,
          kyc_documents: { id_proof: "PAN_Priya_blurry.jpg", address_proof: "Aadhaar_Priya.pdf", selfie: "Selfie_Priya.jpg" },
          personal_details: { full_name: "Priya Sharma", dob: "1994-09-21", pan: "PQRSX9876K" },
          remaining_resubmissions: 2, submission_history: [{ version: 1, submitted_at: nowOffset(-2400), status: "REJECTED", reason: "PAN card photo blurry and IFSC mismatch." }],
          rejected_fields: ["id_proof", "ifsc_code"],
          rejected_field_reasons: { id_proof: "PAN image glare / blurry text — upload clear 300 DPI scan.", ifsc_code: "IFSC ICIC0000190 did not match verified branch." },
          status: "REJECTED", admin_remarks: "PAN card photo is blurry and IFSC branch code did not match.", reviewed_by: 99, submitted_at: nowOffset(-2400), reviewed_at: nowOffset(-2000)
        },
        {
          kyc_id: 1003, user_id: 4,
          kyc_documents: { id_proof: "PAN_Vikram.pdf", address_proof: "DL_Vikram.pdf", selfie: "Selfie_Vikram.jpg" },
          personal_details: { full_name: "Vikram Desai", dob: "1988-11-03", pan: "LMNOP4567Q" },
          remaining_resubmissions: 3, submission_history: [{ version: 1, submitted_at: nowOffset(-8000), status: "APPROVED" }],
          status: "APPROVED", admin_remarks: "Verified.", reviewed_by: 99, submitted_at: nowOffset(-8000), reviewed_at: nowOffset(-7900)
        },
        {
          kyc_id: 1004, user_id: 5,
          kyc_documents: { id_proof: "PAN_Neha.pdf", address_proof: "Passport_Neha.pdf", selfie: "Selfie_Neha.jpg" },
          personal_details: { full_name: "Neha Kapoor", dob: "1992-07-24", pan: "HIJKL3344M" },
          remaining_resubmissions: 3, submission_history: [{ version: 1, submitted_at: nowOffset(-7000), status: "APPROVED" }],
          status: "APPROVED", admin_remarks: "Verified.", reviewed_by: 99, submitted_at: nowOffset(-7000), reviewed_at: nowOffset(-6900)
        },
        {
          kyc_id: 1005, user_id: 6,
          kyc_documents: { id_proof: "PAN_Kavya.pdf", address_proof: "Passport_Kavya.pdf", selfie: "Selfie_Kavya.jpg" },
          personal_details: { full_name: "Kavya Nair", dob: "1993-03-10", pan: "KAVYA5512N" },
          remaining_resubmissions: 3, submission_history: [{ version: 1, submitted_at: nowOffset(-90), status: "PENDING" }],
          rejected_fields: [], rejected_field_reasons: {},
          status: "PENDING", admin_remarks: "", reviewed_by: null, submitted_at: nowOffset(-90), reviewed_at: null
        }
      ],

      categories: [
        { category_id: 1, category_name: "Vintage Watches", description: "Mechanical, automatic & heritage timepieces", commission_percentage: 8.5, third_party_required: true, is_active: true },
        { category_id: 2, category_name: "Fine Art", description: "Paintings, lithographs & signed prints", commission_percentage: 10.0, third_party_required: true, is_active: true },
        { category_id: 3, category_name: "Vintage Cameras", description: "Film cameras, lenses & optical collectibles", commission_percentage: 7.5, third_party_required: false, is_active: true },
        { category_id: 4, category_name: "Coins & Numismatics", description: "Historic gold/silver coins & rare currency", commission_percentage: 6.0, third_party_required: true, is_active: true },
        { category_id: 5, category_name: "Musical Instruments", description: "Vintage guitars, pianos & studio gear", commission_percentage: null, third_party_required: false, is_active: true },
        { category_id: 6, category_name: "Textiles & Decor", description: "Handwoven shawls, carvings & heirloom decor", commission_percentage: null, third_party_required: false, is_active: true }
      ],

      products: [
        {
          product_id: 201, seller_id: 4, category_id: 1, address_id: 4,
          title: "1968 Omega Speedmaster Professional Cal. 321", brand: "Omega", serial_number: "26551984",
          description: "Pre-moon calibre 321 chronograph with original stepped dial, dot-over-90 bezel, and extract from Omega archives.",
          condition: "USED", photos: ["omega_front.jpg", "omega_caseback.jpg", "omega_movement.jpg"], videos: ["omega_chronograph_run.mp4"],
          certificates: ["Omega Archive Extract #8821", "Horology Lab Auth Cert"],
          condition_report: "Grade A- (Vintage). Original tritium patina intact; +4s/day amplitude 275°.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 202, seller_id: 4, category_id: 2, address_id: 4,
          title: "Raja Ravi Varma Lithograph — 'Shakuntala' (1912 Press)", brand: "Ravi Varma Press", serial_number: "RVP-1912-09",
          description: "Early oleograph printed at Karla-Lonavala press with period teakwood frame and provenance letter.",
          condition: "USED", photos: ["shakuntala_full.jpg", "shakuntala_stamp.jpg"], videos: [],
          certificates: ["Provenance Dossier 2023", "Paper Conservation Report"],
          condition_report: "Minor age toning along lower margin; pigments vivid.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 203, seller_id: 1, category_id: 3, address_id: 1,
          title: "1954 Leica M3 Double Stroke + 50mm Summicron", brand: "Leica", serial_number: "704218",
          description: "Early double-stroke M3 rangefinder with collapsible 50mm f/2 Summicron rigid lens.",
          condition: "USED", photos: ["leica_top.jpg", "leica_lens.jpg"], videos: ["shutter_test.mp4"],
          certificates: ["Original 1955 Invoice Copy"],
          condition_report: "Clean viewfinder, shutter speeds accurate.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 204, seller_id: 4, category_id: 6, address_id: 4,
          title: "Handwoven Kani Pashmina Heritage Shawl", brand: "Kashmir Loom Guild", serial_number: "KLG-772",
          description: "Unused heirloom Kani weave pure Cashmere shawl with GI certification tag.",
          condition: "NEW", photos: ["pashmina_weave.jpg", "pashmina_gi_tag.jpg"], videos: [],
          certificates: ["GI Craft Authenticity Tag"],
          condition_report: "Mint / Unused with original cedar box.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 205, seller_id: 4, category_id: 6, address_id: 4,
          title: "Antique Mysore Rosewood Inlay Chess Set", brand: "Mysore Artisans", serial_number: "MY-1940-C",
          description: "Hand-carved Staunton pieces with mother-of-pearl inlay folding board.",
          condition: "USED", photos: ["chess_board.jpg", "chess_knights.jpg"], videos: [],
          certificates: ["Estate Appraisal Note"],
          condition_report: "Complete 32-piece set; felt bases replaced in 2022.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 206, seller_id: 4, category_id: 4, address_id: 4,
          title: "1918-I George V Gold Sovereign (Bombay Mint)", brand: "Royal Mint Bombay", serial_number: "NGC-6641209",
          description: "Scarce single-year Bombay Mint gold sovereign, NGC graded MS63.",
          condition: "USED", photos: ["coin_obv.jpg", "coin_rev.jpg"], videos: [],
          certificates: ["NGC Slab Certificate #6641209"],
          condition_report: "MS63 Mint State; sharp strike.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 207, seller_id: 1, category_id: 6, address_id: 1,
          title: "Victorian Brass Maritime Telescope (c. 1890)", brand: "Dollond London", serial_number: "DL-890",
          description: "3-draw leather-wrapped brass spyglass with original mahogany box.",
          condition: "USED", photos: ["telescope_open.jpg"], videos: [],
          certificates: ["Antique Shop Receipt"],
          condition_report: "Optics clear; light patina on brass tubes.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 208, seller_id: 1, category_id: 5, address_id: 1,
          title: "1972 Gibson Les Paul Custom Black Beauty", brand: "Gibson", serial_number: "914203",
          description: "All-original fretless wonder with T-Top humbuckers and original chainsaw case.",
          condition: "USED", photos: ["lespaul_front.jpg", "lespaul_headstock.jpg"], videos: ["sound_check.mp4"],
          certificates: ["Vintage Guitar Luthier Report"],
          condition_report: "Original pots dated 1972; minor buckle rash.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 212, seller_id: 4, category_id: 3, address_id: 4,
          title: "1964 Nikon F Photomic Chrome + 50mm f/1.4", brand: "Nikon", serial_number: "6589120",
          description: "Classic mechanical SLR camera in collector grade.",
          condition: "USED", photos: ["nikon_f.jpg"], videos: [],
          certificates: ["Camera Guild Inspection"],
          condition_report: "Clean prism, crisp shutter.", verification_status: "VERIFIED", listed: true
        },
        {
          product_id: 209, seller_id: 1, category_id: 1, address_id: 1,
          title: "1971 Seiko 6139-6002 'Pogue' Chronograph", brand: "Seiko", serial_number: "1N0421",
          description: "Golden yellow dial automatic chronograph, original Pepsi bezel.",
          condition: "USED", photos: ["seiko_pogue.jpg", "seiko_caseback.jpg"], videos: ["seiko_chrono_run.mp4"],
          certificates: ["Watchmaker Service Receipt"],
          condition_report: "Grade A-. Movement serviced 2025.", verification_status: "AWAITING_SELLER_ACCEPTANCE", listed: false
        },
        {
          product_id: 210, seller_id: 1, category_id: 3, address_id: 1,
          title: "Hasselblad 500C/M Chrome Medium Format Kit", brand: "Hasselblad", serial_number: "UC141022",
          description: "Body with Carl Zeiss Planar 80mm f/2.8 and A12 film magazine.",
          condition: "USED", photos: ["hasselblad_kit.jpg"], videos: [],
          certificates: ["Camera_Manual.pdf"],
          condition_report: "Awaiting ownership invoice & serial photo.", verification_status: "PENDING", listed: false
        },
        {
          product_id: 211, seller_id: 4, category_id: 4, address_id: 4,
          title: "1862 Queen Victoria Silver Rupee Uncirculated", brand: "Calcutta Mint", serial_number: "PCGS-4412",
          description: "Encapsulated high-grade silver rupee with subtle cabinet toning.",
          condition: "USED", photos: ["victoria_rupee.jpg"], videos: [],
          certificates: ["PCGS Certification"],
          condition_report: "In third-party grading lab check.", verification_status: "PENDING", listed: false
        },
        {
          product_id: 213, seller_id: 1, category_id: 2, address_id: 1,
          title: "1958 Jamini Roy Tempera Study (Withdrawn Draft)", brand: "Jamini Roy Studio", serial_number: "JR-58-11",
          description: "Seller withdrew before inspection due to private family sale.",
          condition: "USED", photos: ["jamini_study.jpg"], videos: [],
          certificates: ["Family Provenance Note"],
          condition_report: "Withdrawn by seller.", verification_status: "WITHDRAWN", listed: false
        },
        {
          product_id: 214, seller_id: 1, category_id: 1, address_id: 1,
          title: "1982 Rolex Submariner (Unverified Bezel)", brand: "Rolex", serial_number: "7412009",
          description: "Submitted without original movement verification.",
          condition: "USED", photos: ["sub_dial.jpg"], videos: [],
          certificates: ["Local Receipt"],
          condition_report: "Failed lab authentication; resubmission limit exhausted.", verification_status: "REJECTED", listed: false
        },
        {
          product_id: 215, seller_id: 1, category_id: 3, address_id: 1,
          title: "1964 Omega Seamaster 300 (Draft Consignment)", brand: "Omega", serial_number: "21908441",
          description: "Draft submission awaiting complete caseback macro photos before admin review.",
          condition: "USED", photos: ["omega_dial.jpg"], videos: [],
          certificates: ["Watchmaker Invoice"],
          condition_report: "Saved as draft by seller.", verification_status: "DRAFT", listed: false
        },
        {
          product_id: 216, seller_id: 1, category_id: 1, address_id: 1,
          title: "1976 Grand Seiko 6146 Hi-Beat 36000", brand: "Grand Seiko", serial_number: "6146-8000",
          description: "High-beat mechanical vintage dress watch with sharp Zaratsu facets and signed crown.",
          condition: "USED", photos: ["gs_front.jpg", "gs_caseback.jpg"], videos: ["gs_sweep.mp4"],
          certificates: ["Seiko Archive Extract"],
          condition_report: "Newly submitted; awaiting admin initial triage.", verification_status: "PENDING", listed: false
        },
        {
          product_id: 217, seller_id: 1, category_id: 4, address_id: 1,
          title: "1947 British India Bombay Mint Proof Set", brand: "Bombay Mint", serial_number: "BM-1947-P4",
          description: "Verified four-coin presentation proof set with original velvet case.",
          condition: "MINT", photos: ["proof_set.jpg"], videos: [],
          certificates: ["NGC Encapsulation", "Original Mint Case"],
          condition_report: "Fully verified and valuation accepted; ready for scheduling.", verification_status: "APPROVED", listed: true
        },
        {
          product_id: 218, seller_id: 1, category_id: 3, address_id: 1,
          title: "1974 Olympus OM-1 + 50mm f/1.4 Silver Nose", brand: "Olympus", serial_number: "OM1-229104",
          description: "All-mechanical 35mm SLR body with light meter calibrated and clear viewfinder.",
          condition: "USED", photos: ["om1_front.jpg"], videos: [],
          certificates: ["Camera House CLA Slip"],
          condition_report: "Verified clean optical glass and accurate shutter speeds.", verification_status: "APPROVED", listed: true
        },
        {
          product_id: 219, seller_id: 1, category_id: 1, address_id: 1,
          title: "1968 Universal Geneve Polerouter Microtor", brand: "Universal Geneve", serial_number: "UG-204610",
          description: "Gerald Genta designed crosshair dial micro-rotor automatic.",
          condition: "USED", photos: ["polerouter.jpg"], videos: [],
          certificates: ["Master Watchmaker Service Log"],
          condition_report: "Original signed plexiglass and micro-rotor movement.", verification_status: "APPROVED", listed: true
        },
        {
          product_id: 220, seller_id: 1, category_id: 1, address_id: 1,
          title: "1966 Jaeger-LeCoultre Memovox Alarm Cal. K825", brand: "Jaeger-LeCoultre", serial_number: "JLC-1994021",
          description: "Bumper automatic mechanical alarm wristwatch in 18k yellow gold.",
          condition: "USED", photos: ["memovox_front.jpg", "memovox_crown.jpg"], videos: ["alarm_chime.mp4"],
          certificates: ["Collector Bill of Sale"],
          condition_report: "Initial ownership docs verified; physical inspection required.", verification_status: "PENDING_THIRD_PARTY_VERIFICATION", custody_status: "WITH_SELLER", listed: false
        }
      ],

      experts: [
        {
          expert_id: 1, name: "Raghavendra Rao", email: "r.rao@chronoslab.demo", mobile_no: "+91 98200 77812",
          specializations: [1, 3], qualifications: "WOSTEP Master Horologist & Optical Instrument Appraiser",
          experience_years: 18, availability: "AVAILABLE", status: "ACTIVE", completed_verifications: 42
        },
        {
          expert_id: 2, name: "Dr. Ashwin Sen", email: "ashwin@numisverify.demo", mobile_no: "+91 98450 99811",
          specializations: [4, 6], qualifications: "ANA Certified Numismatist & Precious Metals Appraiser",
          experience_years: 15, availability: "AVAILABLE", status: "ACTIVE", completed_verifications: 61
        },
        {
          expert_id: 3, name: "Meenakshi Bose", email: "mbose@artguild.demo", mobile_no: "+91 98111 66702",
          specializations: [2, 5, 6], qualifications: "M.A. Art Conservation · Pigment & Provenance Specialist",
          experience_years: 11, availability: "AVAILABLE", status: "ACTIVE", completed_verifications: 29
        },
        {
          expert_id: 4, name: "Suresh Nair", email: "snair@opticsverify.demo", mobile_no: "+91 98950 44120",
          specializations: [1, 3], qualifications: "Master Watchmaker & Vintage Rangefinder Specialist",
          experience_years: 9, availability: "AVAILABLE", status: "ACTIVE", completed_verifications: 19
        },
        {
          expert_id: 5, name: "Farhan Qureshi", email: "fqureshi@deccangrade.demo", mobile_no: "+91 97000 11220",
          specializations: [4], qualifications: "Certified Silver Coin & Bullion Grader",
          experience_years: 4, availability: "UNAVAILABLE", status: "INACTIVE", completed_verifications: 0
        }
      ],

      verification_links: [
        {
          link_id: 1, token: "vb_exp_303_demo", request_id: 303, expert_id: 2,
          otp_code: "482910", otp_verified: false, used: false, revoked: false, failed_otp_attempts: 0,
          purpose: "INITIAL_INSPECTION",
          created_at: nowOffset(-90), expires_at: nowOffset(2880), submitted_at: null
        }
      ],

      product_requests: [
        {
          request_id: 301, product_id: 209, seller_id: 1,
          documents_detail: {
            product_photos: "seiko_pogue_front.jpg, seiko_caseback.jpg",
            video_proof: "seiko_chrono_run.mp4",
            ownership_invoice: "Watch_Purchase_Receipt.pdf",
            authenticity_certificate: "Watchmaker_Service_Cert.pdf"
          },
          documents_list: [
            { doc_id: 1, doc_type: "Ownership Invoice", file_name: "Watch_Purchase_Receipt.pdf", size_label: "510 KB" },
            { doc_id: 2, doc_type: "Authenticity Certificate", file_name: "Watchmaker_Service_Cert.pdf", size_label: "830 KB" }
          ],
          documents: ["Watch_Purchase_Receipt.pdf", "Watchmaker_Service_Cert.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 45000, reserve_price: 55000, entry_fee: 250,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 1000, maximum_bid_limit: 200000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 65000, estimated_min_price: 58000, estimated_max_price: 75000, valuation_source: "EXPERT",
          status: "AWAITING_SELLER_ACCEPTANCE", verification_stage: "AWAITING_SELLER_ACCEPTANCE", verification_type: "THIRD_PARTY",
          expert_info: { expert_id: 1, name: "Raghavendra Rao", email: "r.rao@chronoslab.demo", mobile_no: "+91 98200 77812", qualifications: "WOSTEP Master Horologist & Optical Instrument Appraiser", experience_years: 18 },
          expert_report: { decision: "APPROVED", authenticity_result: "AUTHENTIC", authenticity_summary: "Original 6139B automatic movement, purchase receipt & service certificate verified.", condition_grade: "Vintage Grade A-", verified_serial: "194881", estimated_min_price: 58000, estimated_max_price: 75000, remarks: "Original 6139B automatic movement, purchase receipt & service certificate verified.", submitted_at: nowOffset(-380) },
          third_party_status: "APPROVED",
          third_party_details: { expert_name: "Raghavendra Rao", reference: "EXP-301-1" },
          third_party_certificates: [
            { id: 1, title: "Horology Authenticity & Valuation Report", url: "https://chronoslab.demo/cert/CIL-9921" }
          ],
          third_party_photos: [
            { id: 1, label: "Movement & Serial Macro Verification", url: "", isSvgDemo: true, catId: 1 }
          ],
          verification_remarks: "Verified original 6139B movement and provenance documents.",
          admin_remarks: "Referred to third-party expert. Expert approved & provided market valuation.",
          rejection_reason: "", unlist_remarks: "",
          correction_fields: [], submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-1500), remarks: "Submitted for verification" }, { version: 2, action: "EXPERT_APPROVED", at: nowOffset(-380), remarks: "Expert Raghavendra Rao approved & valued ₹58k–₹75k" }],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-1500), reviewed_at: nowOffset(-300)
        },
        {
          request_id: 302, product_id: 210, seller_id: 1,
          documents_detail: {
            product_photos: "hasselblad_kit.jpg",
            video_proof: "shutter_clip.mp4",
            ownership_invoice: "Missing_Invoice.pdf",
            authenticity_certificate: "Camera_Manual.pdf"
          },
          documents_list: [
            { doc_id: 1, doc_type: "Ownership Invoice", file_name: "Missing_Invoice.pdf", size_label: "120 KB" },
            { doc_id: 2, doc_type: "Manual / Papers", file_name: "Camera_Manual.pdf", size_label: "940 KB" }
          ],
          documents: ["Missing_Invoice.pdf", "Camera_Manual.pdf"],
          auction_configuration: {
            auction_type: "First-price sealed", base_price: 110000, reserve_price: 130000, entry_fee: 500,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 2500, maximum_bid_limit: 400000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: false, anti_sniping_enabled: false, auto_price_reduction: false
          },
          expected_price: 150000, estimated_min_price: null, estimated_max_price: null,
          status: "CORRECTION_REQUIRED", verification_stage: "CORRECTION_REQUIRED", verification_type: "ADMIN",
          third_party_status: "NOT_REQUIRED", third_party_details: null, third_party_certificates: [], third_party_photos: [],
          verification_remarks: "Ownership invoice unreadable and serial number missing.",
          admin_remarks: "Please re-upload Ownership Invoice and correct Serial Number only (remaining verified fields are disabled).",
          correction_fields: ["ownership_invoice", "serial_number"],
          submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-900), remarks: "Initial submission" }, { version: 2, action: "CORRECTION_REQUIRED", at: nowOffset(-400), remarks: "Requested ownership_invoice, serial_number" }],
          remaining_resubmissions: 2, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-900), reviewed_at: nowOffset(-400)
        },
        {
          request_id: 303, product_id: 211, seller_id: 4,
          documents_detail: {
            product_photos: "victoria_rupee.jpg",
            video_proof: "",
            ownership_invoice: "Purchase_Invoice.pdf",
            authenticity_certificate: "PCGS_Slab_Photo.jpg"
          },
          documents_list: [
            { doc_id: 1, doc_type: "Authenticity Certificate", file_name: "PCGS_Slab_Photo.jpg", size_label: "490 KB" },
            { doc_id: 2, doc_type: "Ownership Invoice", file_name: "Purchase_Invoice.pdf", size_label: "310 KB" }
          ],
          documents: ["PCGS_Slab_Photo.jpg", "Purchase_Invoice.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 18000, reserve_price: 22000, entry_fee: 0,
            security_deposit_percentage: 10, buy_now_enabled: true, buy_now_price: 35000,
            minimum_bid_increment: 500, maximum_bid_limit: 100000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 28000, estimated_min_price: null, estimated_max_price: null, valuation_source: null,
          status: "PENDING", verification_stage: "AWAITING_EXPERT_VERIFICATION", verification_type: "THIRD_PARTY",
          expert_info: { expert_id: 2, name: "Dr. Ashwin Sen", email: "ashwin@numisverify.demo", mobile_no: "+91 98450 99811", qualifications: "ANA Certified Numismatist & Precious Metals Appraiser", experience_years: 15 },
          expert_report: null,
          third_party_status: "LINK_SENT",
          third_party_details: { expert_name: "Dr. Ashwin Sen", reference: "EXP-303-2" },
          third_party_certificates: [],
          third_party_photos: [],
          verification_remarks: "Secure verification link dispatched directly to expert email.",
          admin_remarks: "Third-party verification requested by Admin. Seller selected Dr. Ashwin Sen.",
          rejection_reason: "", unlist_remarks: "",
          correction_fields: [],
          submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-120), remarks: "Submitted for verification" }, { version: 2, action: "EXPERT_LINK_EMAILED", at: nowOffset(-90), remarks: "Seller selected Dr. Ashwin Sen; secure link emailed to ashwin@numisverify.demo" }],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-120), reviewed_at: null
        },
        {
          request_id: 304, product_id: 213, seller_id: 1,
          documents_detail: {
            product_photos: "jamini_study.jpg", video_proof: "", ownership_invoice: "Family_Provenance.pdf", authenticity_certificate: ""
          },
          documents_list: [{ doc_id: 1, doc_type: "Provenance Note", file_name: "Family_Provenance.pdf", size_label: "250 KB" }],
          documents: ["Family_Provenance.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 180000, reserve_price: 210000, entry_fee: 500,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 5000, maximum_bid_limit: 500000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 250000, estimated_min_price: null, estimated_max_price: null,
          status: "WITHDRAWN", verification_stage: "WITHDRAWN", verification_type: "THIRD_PARTY",
          third_party_status: "PENDING", third_party_details: null, third_party_certificates: [], third_party_photos: [],
          verification_remarks: "Seller withdrew submission prior to verification.",
          admin_remarks: "Withdrawn by seller — read-only record; Admin cannot edit or approve.",
          correction_fields: [],
          submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-1800), remarks: "Submitted" }, { version: 2, action: "WITHDRAWN", at: nowOffset(-1600), remarks: "Withdrawn by seller" }],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-1800), reviewed_at: null
        },
        {
          request_id: 305, product_id: 214, seller_id: 1,
          documents_detail: {
            product_photos: "sub_dial.jpg", video_proof: "", ownership_invoice: "Local_Receipt.pdf", authenticity_certificate: ""
          },
          documents_list: [{ doc_id: 1, doc_type: "Ownership Invoice", file_name: "Local_Receipt.pdf", size_label: "190 KB" }],
          documents: ["Local_Receipt.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 420000, reserve_price: 450000, entry_fee: 1000,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 5000, maximum_bid_limit: 900000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 520000, estimated_min_price: null, estimated_max_price: null,
          status: "REJECTED", verification_stage: "REJECTED", verification_type: "THIRD_PARTY",
          third_party_status: "FAILED", third_party_details: { agency: "Chronos India Lab", reference: "CIL-8102" },
          third_party_certificates: [{ id: 1, title: "Chronos Lab Rejection Memo", url: "https://chronoslab.demo/cert/CIL-8102" }],
          third_party_photos: [],
          verification_remarks: "Aftermarket bezel insert detected; 3rd-party check failed.",
          admin_remarks: "Final rejection after max resubmissions exhausted. Only appeal justification is permitted.",
          correction_fields: [],
          submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-5000), remarks: "Submitted" }, { version: 2, action: "FINAL_REJECTED", at: nowOffset(-4200), remarks: "Resubmissions exhausted" }],
          remaining_resubmissions: 0, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-5000), reviewed_at: nowOffset(-4200)
        },
        {
          request_id: 306, product_id: 215, seller_id: 1,
          documents_detail: {
            product_photos: "omega_dial.jpg", video_proof: "",
            ownership_invoice: "Omega_Purchase.pdf", authenticity_certificate: ""
          },
          documents_list: [
            { doc_id: 1, doc_type: "Ownership Invoice", file_name: "Omega_Purchase.pdf", size_label: "410 KB" }
          ],
          documents: ["Omega_Purchase.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 210000, reserve_price: 245000, entry_fee: 500,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 2500, maximum_bid_limit: 500000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 280000, estimated_min_price: null, estimated_max_price: null,
          status: "DRAFT", verification_stage: "DRAFT", verification_type: "ADMIN",
          third_party_status: "NOT_REQUIRED", third_party_details: null, third_party_certificates: [], third_party_photos: [],
          verification_remarks: "", admin_remarks: "Saved draft — complete remaining photos before submitting.",
          correction_fields: [],
          submission_history: [{ version: 1, action: "DRAFT_SAVED", at: nowOffset(-45), remarks: "Draft saved by seller" }],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: null, reviewed_at: null
        },
        {
          request_id: 307, product_id: 216, seller_id: 1,
          documents_detail: {
            product_photos: "gs_front.jpg, gs_caseback.jpg", video_proof: "gs_sweep.mp4",
            ownership_invoice: "GS_Invoice_1976.pdf", authenticity_certificate: "Seiko_Archive.pdf"
          },
          documents_list: [
            { doc_id: 1, doc_type: "Ownership Invoice", file_name: "GS_Invoice_1976.pdf", size_label: "540 KB" },
            { doc_id: 2, doc_type: "Authenticity Certificate", file_name: "Seiko_Archive.pdf", size_label: "620 KB" }
          ],
          documents: ["GS_Invoice_1976.pdf", "Seiko_Archive.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 85000, reserve_price: 98000, entry_fee: 500,
            security_deposit_percentage: 10, buy_now_enabled: true, buy_now_price: 135000,
            minimum_bid_increment: 2000, maximum_bid_limit: 300000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 115000, estimated_min_price: null, estimated_max_price: null,
          status: "SUBMITTED", verification_stage: "SUBMITTED", verification_type: "ADMIN",
          third_party_status: "PENDING", third_party_details: null, third_party_certificates: [], third_party_photos: [],
          verification_remarks: "In queue for initial admin screening.",
          admin_remarks: "", correction_fields: [],
          submission_history: [{ version: 1, action: "SUBMITTED", at: nowOffset(-35), remarks: "Submitted for verification" }],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-35), reviewed_at: null
        },
        {
          request_id: 308, product_id: 217, seller_id: 1,
          documents_detail: {
            product_photos: "proof_set.jpg", video_proof: "",
            ownership_invoice: "Collector_Receipt.pdf", authenticity_certificate: "NGC_Proof_1947.pdf"
          },
          documents_list: [
            { doc_id: 1, doc_type: "NGC Certificate", file_name: "NGC_Proof_1947.pdf", size_label: "470 KB" }
          ],
          documents: ["NGC_Proof_1947.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 42000, reserve_price: 48000, entry_fee: 250,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 1000, maximum_bid_limit: 150000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 55000, estimated_min_price: 48000, estimated_max_price: 62000, valuation_source: "EXPERT",
          status: "APPROVED", verification_stage: "APPROVED", verification_type: "THIRD_PARTY",
          expert_info: { expert_id: 2, name: "Dr. Ashwin Sen", email: "ashwin@numisverify.demo", mobile_no: "+91 98450 99811", qualifications: "ANA Certified Numismatist & Precious Metals Appraiser", experience_years: 15 },
          expert_report: { decision: "APPROVED", authenticity_result: "AUTHENTIC", authenticity_summary: "NGC encapsulated 1947 Bombay Mint proof set matched slab #BM-1947-P4.", condition_grade: "MINT", verified_serial: "BM-1947-P4", estimated_min_price: 48000, estimated_max_price: 62000, remarks: "Authentic 1947 Bombay Mint Proof Set confirmed.", submitted_at: nowOffset(-560) },
          third_party_status: "APPROVED",
          third_party_details: { expert_name: "Dr. Ashwin Sen", reference: "EXP-308-2" },
          third_party_certificates: [{ id: 1, title: "NGC Slab Verification", url: "https://numisverify.demo/case/NVI-502" }],
          third_party_photos: [],
          verification_remarks: "Authentic 1947 Bombay Mint Proof Set confirmed.",
          admin_remarks: "Third-party verification completed; seller accepted expert valuation.",
          rejection_reason: "", unlist_remarks: "",
          correction_fields: [],
          submission_history: [
            { version: 1, action: "SUBMITTED", at: nowOffset(-2200), remarks: "Submitted" },
            { version: 2, action: "EXPERT_APPROVED", at: nowOffset(-560), remarks: "Expert approved & valued ₹48k–₹62k" },
            { version: 3, action: "APPROVED", at: nowOffset(-500), remarks: "Seller accepted valuation — product auto-approved" }
          ],
          remaining_resubmissions: 3, valuation_status: "ACCEPTED",
          appeal_justification: "", submitted_at: nowOffset(-2200), reviewed_at: nowOffset(-500)
        },
        {
          request_id: 309, product_id: 220, seller_id: 1,
          documents_detail: {
            product_photos: "memovox_front.jpg, memovox_crown.jpg", video_proof: "alarm_chime.mp4",
            ownership_invoice: "Collector_Bill_Memovox.pdf", authenticity_certificate: ""
          },
          documents_list: [{ doc_id: 1, doc_type: "Ownership Invoice", file_name: "Collector_Bill_Memovox.pdf", size_label: "580 KB" }],
          documents: ["Collector_Bill_Memovox.pdf"],
          auction_configuration: {
            auction_type: "Open-bid", base_price: 195000, reserve_price: 225000, entry_fee: 500,
            security_deposit_percentage: 10, buy_now_enabled: false, buy_now_price: 0,
            minimum_bid_increment: 5000, maximum_bid_limit: 500000,
            payment_deadline_hours: 48, dispute_period_hours: 72, anti_sniping_seconds: 30, extending_seconds: 120,
            proxy_bidding_enabled: true, anti_sniping_enabled: true, auto_price_reduction: false
          },
          expected_price: 260000, estimated_min_price: null, estimated_max_price: null, valuation_source: null,
          status: "PENDING", verification_stage: "PENDING_THIRD_PARTY_VERIFICATION", verification_type: "THIRD_PARTY",
          expert_info: null,
          expert_report: null,
          third_party_status: "PENDING", third_party_details: null, third_party_certificates: [], third_party_photos: [],
          verification_remarks: "",
          admin_remarks: "Admin requested third-party verification. Seller must select an active, available category specialist.",
          rejection_reason: "", unlist_remarks: "",
          correction_fields: [],
          submission_history: [
            { version: 1, action: "SUBMITTED", at: nowOffset(-180), remarks: "Submitted by seller" },
            { version: 2, action: "PENDING_THIRD_PARTY_VERIFICATION", at: nowOffset(-60), remarks: "Admin requested third-party expert verification; awaiting seller expert selection" }
          ],
          remaining_resubmissions: 3, valuation_status: "PENDING",
          appeal_justification: "", submitted_at: nowOffset(-180), reviewed_at: null
        }
      ],

      auctions: [
        {
          auction_id: 101, product_id: 201, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 250000, reserve_price: 300000, current_price: 315000, estimated_min: 300000, estimated_max: 420000,
          minimum_bid_increment: 5000, maximum_bid_limit: 800000, start_time: nowOffset(-120), end_time: nowOffset(8), original_end_time: nowOffset(8),
          proxy_bidding_enabled: true, buy_now_enabled: true, buy_now_price: 450000, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 1000, commission_percentage: 8.5, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "10% refundable security deposit + ₹1,000 entry fee. Registration closes once live.",
          status: "LIVE", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-130)
        },
        {
          auction_id: 102, product_id: 202, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "First-price sealed", base_price: 120000, reserve_price: 150000, current_price: 165000, estimated_min: 140000, estimated_max: 210000,
          minimum_bid_increment: 2000, maximum_bid_limit: 500000, start_time: nowOffset(-90), end_time: nowOffset(45), original_end_time: nowOffset(45),
          proxy_bidding_enabled: false, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: false, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 500, commission_percentage: 10.0, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "First-price sealed-bid: one bid per registered participant, bids remain hidden until close.",
          status: "LIVE", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-100)
        },
        {
          auction_id: 103, product_id: 203, seller_id: 1, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Second-price sealed", base_price: 140000, reserve_price: 160000, current_price: 178000, estimated_min: 160000, estimated_max: 220000,
          minimum_bid_increment: 2500, maximum_bid_limit: 400000, start_time: nowOffset(-60), end_time: nowOffset(90), original_end_time: nowOffset(90),
          proxy_bidding_enabled: false, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: false, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 500, commission_percentage: 7.5, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Second-price sealed-bid (Vickrey): one sealed bid per participant; highest bidder pays second-highest bid.",
          status: "LIVE", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-75)
        },
        {
          auction_id: 104, product_id: 204, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Buy Now", base_price: 42000, reserve_price: 42000, current_price: 42000, estimated_min: 40000, estimated_max: 48000,
          minimum_bid_increment: 0, maximum_bid_limit: 42000, start_time: nowOffset(-180), end_time: nowOffset(1440), original_end_time: nowOffset(1440),
          proxy_bidding_enabled: false, buy_now_enabled: true, buy_now_price: 42000, anti_sniping_enabled: false, anti_sniping_seconds: 0, extending_seconds: 0,
          security_deposit_percentage: 0, entry_fee: 0, commission_percentage: 8.0, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Fixed-price Buy Now listing. Immediate checkout upon purchase.",
          status: "LIVE", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-190)
        },
        {
          auction_id: 105, product_id: 205, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 22000, reserve_price: 28000, current_price: 22000, estimated_min: 25000, estimated_max: 35000,
          minimum_bid_increment: 1000, maximum_bid_limit: 100000, start_time: nowOffset(1440), end_time: nowOffset(4320), original_end_time: nowOffset(4320),
          proxy_bidding_enabled: true, buy_now_enabled: true, buy_now_price: 38000, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 0, commission_percentage: 8.0, price_reduction_settings: { enabled: true, percent: 5 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Upcoming auction — register & pay refundable deposit before start time.",
          status: "UPCOMING", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-60)
        },
        {
          auction_id: 106, product_id: 206, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 65000, reserve_price: 75000, current_price: 88000, estimated_min: 75000, estimated_max: 95000,
          minimum_bid_increment: 2000, maximum_bid_limit: 200000, start_time: nowOffset(-2880), end_time: nowOffset(-60), original_end_time: nowOffset(-60),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 500, commission_percentage: 6.0, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "10% security deposit adjusted against winning bid.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-3000)
        },
        {
          auction_id: 107, product_id: 207, seller_id: 1, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 35000, reserve_price: 40000, current_price: 35000, estimated_min: 34000, estimated_max: 45000,
          minimum_bid_increment: 1000, maximum_bid_limit: 120000, start_time: nowOffset(-4320), end_time: nowOffset(-120), original_end_time: nowOffset(-120),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 0, commission_percentage: 8.0, price_reduction_settings: { enabled: true, percent: 10 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Standard open-bid terms.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-4400)
        },
        {
          auction_id: 108, product_id: 208, seller_id: 1, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 220000, reserve_price: 260000, current_price: 295000, estimated_min: 260000, estimated_max: 330000,
          minimum_bid_increment: 5000, maximum_bid_limit: 600000, start_time: nowOffset(-10080), end_time: nowOffset(-5760), original_end_time: nowOffset(-5760),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 1000, commission_percentage: 8.0, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Standard vintage instrument auction terms.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-10200)
        },
        {
          auction_id: 109, product_id: 212, seller_id: 4, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 38000, reserve_price: 42000, current_price: 49000, estimated_min: 42000, estimated_max: 55000,
          minimum_bid_increment: 1000, maximum_bid_limit: 120000, start_time: nowOffset(-4000), end_time: nowOffset(-2000), original_end_time: nowOffset(-2000),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 0, commission_percentage: 7.5, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Standard camera collectible terms.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-4100)
        },
        {
          auction_id: 110, product_id: 218, seller_id: 1, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 26000, reserve_price: 30000, current_price: 34500, estimated_min: 30000, estimated_max: 42000,
          minimum_bid_increment: 500, maximum_bid_limit: 100000, start_time: nowOffset(-1800), end_time: nowOffset(-240), original_end_time: nowOffset(-240),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 0, commission_percentage: 8.0, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Standard optical collectible auction terms.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-1900)
        },
        {
          auction_id: 111, product_id: 219, seller_id: 1, approved_request_id: null, previous_auction_id: null, rescheduled_to_id: null, round_number: 1,
          auction_type: "Open-bid", base_price: 72000, reserve_price: 80000, current_price: 92000, estimated_min: 80000, estimated_max: 105000,
          minimum_bid_increment: 2000, maximum_bid_limit: 250000, start_time: nowOffset(-3400), end_time: nowOffset(-1200), original_end_time: nowOffset(-1200),
          proxy_bidding_enabled: true, buy_now_enabled: false, buy_now_price: 0, anti_sniping_enabled: true, anti_sniping_seconds: 30, extending_seconds: 120,
          security_deposit_percentage: 10, entry_fee: 500, commission_percentage: 8.5, price_reduction_settings: { enabled: false, percent: 0 },
          payment_deadline_hours: 48, dispute_period_hours: 72,
          terms: "Insured delivery or buyer-arranged vault pickup.",
          status: "COMPLETED", suspicious_flag: false, cancellation_reason: "", change_history: [], published_at: nowOffset(-3500)
        }
      ],

      auction_participants: [
        { participant_id: 401, user_id: 1, auction_id: 101, deposit_amount: 25000, deposit_status: "HELD", entry_fee_amount: 1000, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-135), status: "ACTIVE", joined_at: nowOffset(-135) },
        { participant_id: 405, user_id: 5, auction_id: 101, deposit_amount: 25000, deposit_status: "HELD", entry_fee_amount: 1000, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-132), status: "ACTIVE", joined_at: nowOffset(-132) },
        { participant_id: 408, user_id: 1, auction_id: 102, deposit_amount: 12000, deposit_status: "HELD", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-95), status: "ACTIVE", joined_at: nowOffset(-95) },
        { participant_id: 406, user_id: 5, auction_id: 102, deposit_amount: 12000, deposit_status: "HELD", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-92), status: "ACTIVE", joined_at: nowOffset(-92) },
        { participant_id: 402, user_id: 4, auction_id: 103, deposit_amount: 14000, deposit_status: "HELD", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-70), status: "ACTIVE", joined_at: nowOffset(-70) },
        { participant_id: 407, user_id: 5, auction_id: 103, deposit_amount: 14000, deposit_status: "HELD", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-68), status: "ACTIVE", joined_at: nowOffset(-68) },
        { participant_id: 403, user_id: 1, auction_id: 106, deposit_amount: 6500, deposit_status: "HELD", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 90000, proxy_bidding_enabled: true, terms_accepted_at: nowOffset(-2900), status: "WINNER", joined_at: nowOffset(-2900) },
        { participant_id: 404, user_id: 4, auction_id: 108, deposit_amount: 22000, deposit_status: "ADJUSTED", entry_fee_amount: 1000, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-10100), status: "WINNER", joined_at: nowOffset(-10100) },
        { participant_id: 409, user_id: 1, auction_id: 109, deposit_amount: 3800, deposit_status: "ADJUSTED", entry_fee_amount: 0, entry_fee_status: "N/A", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-4050), status: "WINNER", joined_at: nowOffset(-4050) },
        { participant_id: 410, user_id: 4, auction_id: 110, deposit_amount: 2600, deposit_status: "ADJUSTED", entry_fee_amount: 0, entry_fee_status: "N/A", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-1820), status: "WINNER", joined_at: nowOffset(-1820) },
        { participant_id: 411, user_id: 5, auction_id: 111, deposit_amount: 7200, deposit_status: "ADJUSTED", entry_fee_amount: 500, entry_fee_status: "PAID", max_proxy_bid_price: 0, proxy_bidding_enabled: false, terms_accepted_at: nowOffset(-3420), status: "WINNER", joined_at: nowOffset(-3420) }
      ],

      bids: [
        { bid_id: 501, auction_id: 101, participant_id: 401, user_id: 1, bidder_name: "Aarav Mehta", bid_amount: 260000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-85) },
        { bid_id: 502, auction_id: 101, participant_id: 405, user_id: 5, bidder_name: "Neha Kapoor", bid_amount: 295000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: true, bid_time: nowOffset(-50) },
        { bid_id: 503, auction_id: 101, participant_id: 401, user_id: 1, bidder_name: "Aarav Mehta", bid_amount: 315000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-22) },
        { bid_id: 504, auction_id: 102, participant_id: 406, user_id: 5, bidder_name: "Neha Kapoor", bid_amount: 165000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-40) },
        { bid_id: 505, auction_id: 103, participant_id: 402, user_id: 4, bidder_name: "Vikram Desai", bid_amount: 178000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-35) },
        { bid_id: 506, auction_id: 103, participant_id: 407, user_id: 5, bidder_name: "Neha Kapoor", bid_amount: 162000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-20) },
        { bid_id: 507, auction_id: 106, participant_id: 403, user_id: 1, bidder_name: "Aarav Mehta", bid_amount: 88000, bid_type: "PROXY", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-150) },
        { bid_id: 508, auction_id: 108, participant_id: 404, user_id: 4, bidder_name: "Vikram Desai", bid_amount: 295000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-6000) },
        { bid_id: 509, auction_id: 109, participant_id: 409, user_id: 1, bidder_name: "Aarav Mehta", bid_amount: 49000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-2200) },
        { bid_id: 510, auction_id: 110, participant_id: 410, user_id: 4, bidder_name: "Vikram Desai", bid_amount: 34500, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-300) },
        { bid_id: 511, auction_id: 111, participant_id: 411, user_id: 5, bidder_name: "Neha Kapoor", bid_amount: 92000, bid_type: "MANUAL", bid_status: "VALID", is_anonymous_flag: false, bid_time: nowOffset(-1300) }
      ],

      auction_results: [
        { result_id: 601, auction_id: 106, winner_user_id: 1, winner_participant_id: 403, winning_bid_amount: 88000, final_payable_price: 88000, deposit_adjusted: 6500, remaining_payment: 81500, payment_deadline: nowOffset(2800), payment_status: "PENDING", sale_method: "BID", result_status: "SOLD", review_status: "NORMAL", admin_remarks: "", declared_at: nowOffset(-60) },
        { result_id: 602, auction_id: 107, winner_user_id: null, winner_participant_id: null, winning_bid_amount: 0, final_payable_price: 0, deposit_adjusted: 0, remaining_payment: 0, payment_deadline: null, payment_status: "N/A", sale_method: "BID", result_status: "UNSOLD", review_status: "NORMAL", admin_remarks: "No participants joined prior to close.", declared_at: nowOffset(-120) },
        { result_id: 603, auction_id: 108, winner_user_id: 4, winner_participant_id: 404, winning_bid_amount: 295000, final_payable_price: 295000, deposit_adjusted: 22000, remaining_payment: 0, payment_deadline: nowOffset(-5000), payment_status: "PAID", sale_method: "BID", result_status: "SOLD", review_status: "NORMAL", admin_remarks: "", declared_at: nowOffset(-5760) },
        { result_id: 604, auction_id: 109, winner_user_id: 1, winner_participant_id: 409, winning_bid_amount: 49000, final_payable_price: 49000, deposit_adjusted: 3800, remaining_payment: 0, payment_deadline: nowOffset(-1200), payment_status: "PAID", sale_method: "BID", result_status: "SOLD", review_status: "NORMAL", admin_remarks: "", declared_at: nowOffset(-2000) },
        { result_id: 605, auction_id: 110, winner_user_id: 4, winner_participant_id: 410, winning_bid_amount: 34500, final_payable_price: 34500, deposit_adjusted: 2600, remaining_payment: 0, payment_deadline: nowOffset(-100), payment_status: "PAID", sale_method: "BID", result_status: "SOLD", review_status: "NORMAL", admin_remarks: "", declared_at: nowOffset(-240) },
        { result_id: 606, auction_id: 111, winner_user_id: 5, winner_participant_id: 411, winning_bid_amount: 92000, final_payable_price: 92000, deposit_adjusted: 7200, remaining_payment: 0, payment_deadline: nowOffset(-900), payment_status: "PAID", sale_method: "BID", result_status: "SOLD", review_status: "UNDER_REVIEW", admin_remarks: "Dispute #802 open — settlement on hold.", declared_at: nowOffset(-1200) }
      ],

      orders: [
        {
          order_id: 701, result_id: 603, auction_id: 108, buyer_id: 4, seller_id: 1,
          order_amount: 295000, commission_amount: 23600, net_seller_payout: 271400,
          shipping_address: "9 Indiranagar 100ft Rd, Bengaluru, Karnataka 560038",
          courier_name: "BlueDart Insured Vault", tracking_number: "BD99281740IN",
          shipping_proof: "Dispatch_Receipt_BD.pdf", delivery_proof: "Buyer_Signature_POD.jpg",
          dispatch_date: nowOffset(-4200), delivery_date: nowOffset(-1800), delivery_confirmed_at: nowOffset(-1200),
          settlement_status: "SETTLED", order_status: "CONFIRMED"
        },
        {
          order_id: 702, result_id: 604, auction_id: 109, buyer_id: 1, seller_id: 4,
          order_amount: 49000, commission_amount: 3675, net_seller_payout: 45325,
          shipping_address: "14 Marine Drive, Apt 6B, Mumbai 400020",
          courier_name: "Delhivery Insured", tracking_number: "DLV4481920IN",
          shipping_proof: "Nikon_Dispatch_Slip.pdf", delivery_proof: "",
          dispatch_date: nowOffset(-900), delivery_date: null, delivery_confirmed_at: null,
          settlement_status: "SETTLED", order_status: "DISPATCHED"
        },
        {
          order_id: 703, result_id: 605, auction_id: 110, buyer_id: 4, seller_id: 1,
          order_amount: 34500, commission_amount: 2760, net_seller_payout: 31740,
          shipping_address: "9 Indiranagar 100ft Rd, Bengaluru, Karnataka 560038",
          courier_name: "", tracking_number: "",
          shipping_proof: "", delivery_proof: "",
          dispatch_date: null, delivery_date: null, delivery_confirmed_at: null,
          settlement_status: "PENDING", order_status: "PENDING_DISPATCH"
        },
        {
          order_id: 704, result_id: 606, auction_id: 111, buyer_id: 5, seller_id: 1,
          order_amount: 92000, commission_amount: 7820, net_seller_payout: 84180,
          shipping_address: "41 Koregaon Park, Pune, Maharashtra 411001",
          courier_name: "BlueDart Insured Vault", tracking_number: "BD77192011IN",
          shipping_proof: "UG_Dispatch.pdf", delivery_proof: "UG_POD.jpg",
          dispatch_date: nowOffset(-800), delivery_date: nowOffset(-300), delivery_confirmed_at: null,
          settlement_status: "ON_HOLD", order_status: "DELIVERED"
        }
      ],

      transactions: [
        { transaction_id: 9001, user_id: 1, auction_id: 101, order_id: null, transaction_type: "SECURITY_DEPOSIT", amount: 25000, payment_method: "UPI", provider_reference: "UPI-228190", status: "SUCCESS", remarks: "Deposit held for Lot #101", created_at: nowOffset(-135) },
        { transaction_id: 9002, user_id: 1, auction_id: 101, order_id: null, transaction_type: "ENTRY_FEE", amount: 1000, payment_method: "UPI", provider_reference: "UPI-228191", status: "SUCCESS", remarks: "Entry fee for Lot #101", created_at: nowOffset(-135) },
        { transaction_id: 9003, user_id: 1, auction_id: 106, order_id: null, transaction_type: "SECURITY_DEPOSIT", amount: 6500, payment_method: "CARD", provider_reference: "CRD-441092", status: "SUCCESS", remarks: "Deposit held for Lot #106", created_at: nowOffset(-2900) },
        { transaction_id: 9004, user_id: 4, auction_id: 108, order_id: 701, transaction_type: "FINAL_PAYMENT", amount: 273000, payment_method: "NETBANKING", provider_reference: "NB-889120", status: "SUCCESS", remarks: "Remaining payment after ₹22,000 deposit adjustment", created_at: nowOffset(-5400) },
        { transaction_id: 9005, user_id: 1, auction_id: 108, order_id: 701, transaction_type: "COMMISSION", amount: 23600, payment_method: "ESCROW", provider_reference: "COM-108", status: "SUCCESS", remarks: "8% platform commission deducted", created_at: nowOffset(-4190) },
        { transaction_id: 9006, user_id: 1, auction_id: 108, order_id: 701, transaction_type: "SETTLEMENT", amount: 271400, payment_method: "IMPS", provider_reference: "SET-108-HDFC", status: "SUCCESS", remarks: "Seller payout released upon order dispatch", created_at: nowOffset(-4190) },
        { transaction_id: 9007, user_id: 1, auction_id: 109, order_id: 702, transaction_type: "FINAL_PAYMENT", amount: 45200, payment_method: "UPI", provider_reference: "UPI-771021", status: "SUCCESS", remarks: "Remaining payment after ₹3,800 deposit adjustment", created_at: nowOffset(-1800) },
        { transaction_id: 9008, user_id: 4, auction_id: 109, order_id: 702, transaction_type: "COMMISSION", amount: 3675, payment_method: "ESCROW", provider_reference: "COM-109", status: "SUCCESS", remarks: "7.5% platform commission deducted", created_at: nowOffset(-895) },
        { transaction_id: 9009, user_id: 4, auction_id: 109, order_id: 702, transaction_type: "SETTLEMENT", amount: 45325, payment_method: "IMPS", provider_reference: "SET-109-SBIN", status: "SUCCESS", remarks: "Seller payout released upon order dispatch", created_at: nowOffset(-895) },
        { transaction_id: 9010, user_id: 4, auction_id: 110, order_id: 703, transaction_type: "FINAL_PAYMENT", amount: 31900, payment_method: "UPI", provider_reference: "UPI-990211", status: "SUCCESS", remarks: "Buyer paid remaining balance for Olympus OM-1", created_at: nowOffset(-190) },
        { transaction_id: 9011, user_id: 5, auction_id: 111, order_id: 704, transaction_type: "FINAL_PAYMENT", amount: 84800, payment_method: "NETBANKING", provider_reference: "NB-550192", status: "SUCCESS", remarks: "Buyer paid remaining balance for Polerouter", created_at: nowOffset(-1000) },
        { transaction_id: 9012, user_id: 5, auction_id: 105, order_id: null, transaction_type: "REFUND", amount: 2200, payment_method: "UPI", provider_reference: "REF-PENDING-01", status: "PENDING", remarks: "Pre-auction cancellation deposit refund queued", created_at: nowOffset(-40) },
        { transaction_id: 9013, user_id: 2, auction_id: 104, order_id: null, transaction_type: "FORFEITURE", amount: 5000, payment_method: "ESCROW", provider_reference: "FORF-104", status: "SUCCESS", remarks: "Historical payment default security deposit forfeiture", created_at: nowOffset(-1400) },
        { transaction_id: 9014, user_id: 4, auction_id: 108, order_id: 701, transaction_type: "SETTLEMENT", amount: 12000, payment_method: "IMPS", provider_reference: "IMPS-FAIL-901", status: "FAILED", remarks: "Initial IMPS payout bank gateway timeout (retry needed)", created_at: nowOffset(-70) }
      ],

      invoices: [
        { invoice_id: 8001, transaction_id: 9004, invoice_number: "INV-2026-108B", invoice_type: "BUYER_PURCHASE", amount: 295000, tax_amount: 0, total_amount: 295000, issued_at: nowOffset(-5400) },
        { invoice_id: 8002, transaction_id: 9006, invoice_number: "INV-2026-108S", invoice_type: "SELLER_SETTLEMENT", amount: 271400, tax_amount: 23600, total_amount: 295000, issued_at: nowOffset(-4190) },
        { invoice_id: 8003, transaction_id: 9007, invoice_number: "INV-2026-109B", invoice_type: "BUYER_PURCHASE", amount: 49000, tax_amount: 0, total_amount: 49000, issued_at: nowOffset(-1800) },
        { invoice_id: 8004, transaction_id: 9009, invoice_number: "INV-2026-109S", invoice_type: "SELLER_SETTLEMENT", amount: 45325, tax_amount: 3675, total_amount: 49000, issued_at: nowOffset(-895) },
        { invoice_id: 8005, transaction_id: 9010, invoice_number: "INV-2026-110B", invoice_type: "BUYER_PURCHASE", amount: 34500, tax_amount: 0, total_amount: 34500, issued_at: nowOffset(-190) },
        { invoice_id: 8006, transaction_id: 9011, invoice_number: "INV-2026-111B", invoice_type: "BUYER_PURCHASE", amount: 92000, tax_amount: 0, total_amount: 92000, issued_at: nowOffset(-1000) }
      ],

      disputes: [
        {
          dispute_id: 801, entity_type: "ORDER", order_id: 701, auction_id: 108, transaction_id: 9004,
          raised_by: 4, respondent_id: 1, dispute_type: "DELIVERY", requested_resolution: "RECHECK_AUTHENTICITY",
          description: "Latch on vintage chainsaw guitar case appeared slightly loose upon arrival; requesting verification note.",
          evidence: ["case_latch_photo.jpg"], counter_evidence: ["seller_pre_ship_photo.jpg"],
          requested_evidence_note: "", requested_from: "",
          third_party_verification: { requested: false, agency: "", status: "NOT_REQUESTED", report_url: "", findings: "" },
          return_logistics: { required: false, courier: "", tracking_number: "", dispatched_at: null, received_at: null, condition_status: "PENDING", condition_notes: "" },
          conversation_history: [
            { by: "Vikram Desai (Buyer)", role: "Claimant", text: "Case latch is loose, guitar itself is intact.", evidence: ["case_latch_photo.jpg"], at: nowOffset(-1500) },
            { by: "Aarav Mehta (Seller)", role: "Respondent", text: "Age-related latch patina was photographed prior to vault dispatch.", evidence: ["seller_pre_ship_photo.jpg"], at: nowOffset(-1400) },
            { by: "Meera Iyer (Admin)", role: "Admin", text: "Inspected shipping proof; seller disclosed age-related case wear. Resolved with buyer confirmation.", evidence: [], at: nowOffset(-1250) }
          ],
          status_history: [
            { status: "OPEN", by: "Vikram Desai", note: "Dispute opened on Order #701", at: nowOffset(-1600) },
            { status: "UNDER_REVIEW", by: "Meera Iyer (Admin)", note: "Reviewed shipping & pre-ship condition logs", at: nowOffset(-1350) },
            { status: "RESOLVED", by: "Meera Iyer (Admin)", note: "Seller settlement released; no defect in instrument.", at: nowOffset(-1250) }
          ],
          status: "RESOLVED", approved_resolution: "RELEASE_SETTLEMENT", resolution_type: "SELLER_SETTLEMENT",
          refund_amount: 0, penalty_amount: 0, penalty_target_user_id: null, resolution_executed: true,
          resolution_remarks: "Guitar verified intact; settlement released to seller.",
          decision_issued_at: nowOffset(-1300), appeal_deadline: nowOffset(-1252), acknowledged_at: nowOffset(-1250),
          appeal_submitted_at: null, appeal_reason: "", appeal_evidence: [], withdrawn_at: null, withdrawal_reason: "",
          dispute_deadline: nowOffset(1400), resolved_by: 99, created_at: nowOffset(-1600), resolved_at: nowOffset(-1250)
        },
        {
          dispute_id: 802, entity_type: "ORDER", order_id: 704, auction_id: 111, transaction_id: 9011,
          raised_by: 5, respondent_id: 1, dispute_type: "PRODUCT_AUTHENTICITY", requested_resolution: "PARTIAL_REFUND",
          description: "Minute hand luminescence shows mild patina not clearly framed in macro gallery; requesting inspection review.",
          evidence: ["macro_patina_check.jpg"], counter_evidence: [],
          requested_evidence_note: "", requested_from: "",
          third_party_verification: { requested: false, agency: "", status: "NOT_REQUESTED", report_url: "", findings: "" },
          return_logistics: { required: false, courier: "", tracking_number: "", dispatched_at: null, received_at: null, condition_status: "PENDING", condition_notes: "" },
          conversation_history: [
            { by: "Neha Kapoor (Buyer)", role: "Claimant", text: "Uploaded macro photo of minute hand patina for seller & admin verification.", evidence: ["macro_patina_check.jpg"], at: nowOffset(-220) }
          ],
          status_history: [
            { status: "OPEN", by: "Neha Kapoor", note: "Dispute opened on Delivered Order #704; seller settlement placed ON_HOLD_DISPUTE.", at: nowOffset(-220) }
          ],
          status: "AWAITING_RESPONSE", approved_resolution: "", resolution_type: "",
          refund_amount: 0, penalty_amount: 0, penalty_target_user_id: null, resolution_executed: false,
          resolution_remarks: "",
          decision_issued_at: null, appeal_deadline: null, acknowledged_at: null,
          appeal_submitted_at: null, appeal_reason: "", appeal_evidence: [], withdrawn_at: null, withdrawal_reason: "",
          dispute_deadline: nowOffset(3800), resolved_by: null, created_at: nowOffset(-220), resolved_at: null
        }
      ],

      watchlists: [
        { watchlist_id: 1, user_id: 1, auction_id: 105, reminder_enabled: true },
        { watchlist_id: 2, user_id: 1, auction_id: 102, reminder_enabled: false }
      ],

      notifications: [
        { notification_id: 1, user_id: 1, title: "Won Lot #106 — Complete Remaining Payment", message: "You won '1918-I George V Gold Sovereign' for ₹88,000. Complete remaining payment before deadline.", notification_type: "PAYMENT_DUE", reference_screen: "S13", reference_id: 106, is_read: false, created_at: nowOffset(-55) },
        { notification_id: 2, user_id: 1, title: "Submission #301 Approved — Set Auction Schedule", message: "Your 1971 Seiko Pogue was valued at ₹58,000–₹75,000. Accept valuation to choose start & end time.", notification_type: "PRODUCT_APPROVED", reference_screen: "S18", reference_id: 301, is_read: false, created_at: nowOffset(-300) },
        { notification_id: 3, user_id: 1, title: "Order #702 Dispatched — Nikon F", message: "Delhivery Insured (DLV4481920IN) dispatched. Transit is under buyer responsibility; seller settlement released.", notification_type: "ORDER_DISPATCHED", reference_screen: "S14", reference_id: 109, is_read: false, created_at: nowOffset(-890) },
        { notification_id: 4, user_id: 2, title: "KYC Rejected — Action Required", message: "PAN image was blurry and IFSC did not match. Please correct and resubmit in KYC Verification.", notification_type: "KYC_REJECTED", reference_screen: "profile-kyc", reference_id: 1002, is_read: false, created_at: nowOffset(-2000) },
        { notification_id: 5, user_id: 1, title: "Ready to Dispatch — Order #703", message: "Vikram Desai completed payment for Olympus OM-1. Dispatch item to trigger instant settlement.", notification_type: "DISPATCH_DUE", reference_screen: "sale-detail", reference_id: 703, is_read: false, created_at: nowOffset(-180) },
        { notification_id: 6, user_id: 1, title: "Dispute #802 Opened on Order #704", message: "Buyer Neha Kapoor opened a condition check on Polerouter. Settlement is on hold pending response.", notification_type: "DISPUTE_OPEN", reference_screen: "dispute-detail", reference_id: 802, is_read: false, created_at: nowOffset(-210) }
      ],

      audit_logs: [
        { log_id: 1, actor: "Admin Meera", action: "APPROVED_KYC", target: "User #1 (Aarav Mehta)", at: nowOffset(-9800) },
        { log_id: 2, actor: "Admin Meera", action: "REJECTED_KYC", target: "User #2 (Priya Sharma)", at: nowOffset(-2000) },
        { log_id: 3, actor: "System", action: "DECLARED_RESULT", target: "Auction #106 -> SOLD to Aarav Mehta", at: nowOffset(-60) }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return buildInitialState();
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* ignore */ }
  }

  function resetState() {
    const fresh = buildInitialState();
    saveState(fresh);
    return fresh;
  }

  function nextId(arr, key) {
    if (!arr || arr.length === 0) return 1;
    return Math.max.apply(null, arr.map((item) => Number(item[key]) || 0)) + 1;
  }

  function formatINR(num) {
    return "₹" + Number(num || 0).toLocaleString("en-IN");
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function formatCountdown(iso) {
    if (!iso) return "—";
    const diff = new Date(iso).getTime() - Date.now();
    if (diff <= 0) return "Ended";
    const totalSec = Math.floor(diff / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 24) {
      const days = Math.floor(hrs / 24);
      return `${days}d ${hrs % 24}h`;
    }
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
  }

  global.VoltageBidsStore = {
    loadState,
    saveState,
    resetState,
    nextId,
    formatINR,
    formatDateTime,
    formatCountdown
  };
})(window);
