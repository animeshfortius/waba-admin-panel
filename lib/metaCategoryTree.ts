export interface MetaCategoryNode {
  name: string;
  children?: MetaCategoryNode[];
}

export const META_CATEGORY_TREE: MetaCategoryNode[] = [
  {
    name: "Animals & Pet Supplies",
    children: [
      { name: "Live Animals" },
      {
        name: "Pet Supplies",
        children: [
          {
            name: "Bird Supplies",
            children: [
              {
                name: "Bird Cage Accessories",
                children: [
                  { name: "Bird Cage Bird Baths" },
                  { name: "Bird Cage Food & Water Dishes" },
                ],
              },
              { name: "Bird Cages & Stands" },
              { name: "Bird Food" },
              { name: "Bird Gyms & Playstands" },
              { name: "Bird Ladders & Perches" },
              { name: "Bird Toys" },
              { name: "Bird Treats" },
            ],
          },
          {
            name: "Cat Supplies",
            children: [
              { name: "Cat Apparel" },
              { name: "Cat Beds" },
              {
                name: "Cat Food",
                children: [
                  { name: "Non-prescription Cat Food" },
                  { name: "Prescription Cat Food" },
                ],
              },
              { name: "Cat Furniture" },
              { name: "Cat Furniture Accessories" },
              { name: "Cat Litter" },
              { name: "Cat Litter Box Liners" },
              { name: "Cat Litter Box Mats" },
              { name: "Cat Litter Boxes" },
              { name: "Cat Toys" },
              { name: "Cat Treats" },
            ],
          },
          {
            name: "Dog Supplies",
            children: [
              { name: "Dog Apparel" },
              { name: "Dog Beds" },
              { name: "Dog Diaper Pads & Liners" },
              { name: "Dog Diapers" },
              {
                name: "Dog Food",
                children: [
                  { name: "Non-prescription Dog Food" },
                  { name: "Prescription Dog Food" },
                ],
              },
              { name: "Dog Houses" },
              { name: "Dog Kennel & Run Accessories" },
              { name: "Dog Kennels & Runs" },
              { name: "Dog Toys" },
              { name: "Dog Treadmills" },
              { name: "Dog Treats" },
            ],
          },
          {
            name: "Fish Supplies",
            children: [
              { name: "Aquarium & Pond Tubing" },
              { name: "Aquarium Air Stones & Diffusers" },
              { name: "Aquarium Cleaning Supplies" },
              { name: "Aquarium Decor" },
              { name: "Aquarium Filters" },
              { name: "Aquarium Fish Nets" },
              { name: "Aquarium Gravel & Substrates" },
              { name: "Aquarium Lighting" },
              { name: "Aquarium Overflow Boxes" },
              { name: "Aquarium Stands" },
              { name: "Aquarium Temperature Controllers" },
              { name: "Aquarium Water Treatments" },
              { name: "Aquariums" },
              { name: "Aquatic Plant Fertilizers" },
              { name: "Fish Feeders" },
              { name: "Fish Food" },
            ],
          },
          { name: "Pet Agility Equipment" },
          { name: "Pet Apparel Hangers" },
          { name: "Pet Bed Accessories" },
          { name: "Pet Bells & Charms" },
          {
            name: "Pet Biometric Monitors",
            children: [
              { name: "Pet Glucose Meters" },
              { name: "Pet Pedometers" },
              { name: "Pet Thermometers" },
            ],
          },
          { name: "Pet Bowl Mats" },
          { name: "Pet Bowl Stands" },
          { name: "Pet Bowls, Feeders & Waterers" },
          { name: "Pet Carrier & Crate Accessories" },
          { name: "Pet Carriers & Crates" },
          { name: "Pet Collars & Harnesses" },
          { name: "Pet Containment Systems" },
          { name: "Pet Door Accessories" },
          { name: "Pet Doors" },
          { name: "Pet Eye Drops & Lubricants" },
          { name: "Pet First Aid & Emergency Kits" },
          { name: "Pet Flea & Tick Control" },
          { name: "Pet Food Containers" },
          { name: "Pet Food Scoops" },
          {
            name: "Pet Grooming Supplies",
            children: [
              { name: "Pet Combs & Brushes" },
              { name: "Pet Fragrances & Deodorizing Sprays" },
              { name: "Pet Hair Clippers & Trimmers" },
              { name: "Pet Hair Dryers" },
              { name: "Pet Nail Polish" },
              { name: "Pet Nail Tools" },
              { name: "Pet Shampoo & Conditioner" },
              { name: "Pet Wipes" },
            ],
          },
          { name: "Pet Heating Pad Accessories" },
          { name: "Pet Heating Pads" },
          { name: "Pet ID Tags" },
          { name: "Pet Leash Extensions" },
          { name: "Pet Leashes" },
          { name: "Pet Medical Collars" },
          { name: "Pet Medical Tape & Bandages" },
          { name: "Pet Medicine" },
          { name: "Pet Muzzles" },
          { name: "Pet Oral Care Supplies" },
          { name: "Pet Playpens" },
          { name: "Pet Steps & Ramps" },
          { name: "Pet Strollers" },
          { name: "Pet Sunscreen" },
          {
            name: "Pet Training Aids",
            children: [
              { name: "Pet Training Clickers & Treat Dispensers" },
              { name: "Pet Training Pad Holders" },
              { name: "Pet Training Pads" },
              { name: "Pet Training Sprays & Solutions" },
            ],
          },
          { name: "Pet Vitamins & Supplements" },
          { name: "Pet Waste Bag Dispensers & Holders" },
          { name: "Pet Waste Bags" },
          { name: "Pet Waste Disposal Systems & Tools" },
          {
            name: "Reptile & Amphibian Supplies",
            children: [
              { name: "Reptile & Amphibian Food" },
              { name: "Reptile & Amphibian Habitat Accessories" },
              { name: "Reptile & Amphibian Habitat Heating & Lighting" },
              { name: "Reptile & Amphibian Habitats" },
              { name: "Reptile & Amphibian Substrates" },
            ],
          },
          {
            name: "Small Animal Supplies",
            children: [
              { name: "Small Animal Bedding" },
              { name: "Small Animal Food" },
              { name: "Small Animal Habitat Accessories" },
              { name: "Small Animal Habitats & Cages" },
              { name: "Small Animal Treats" },
            ],
          },
          { name: "Vehicle Pet Barriers" },
        ],
      },
    ],
  },
  {
    name: "Apparel & Accessories",
    children: [
      {
        name: "Clothing",
        children: [
          {
            name: "Activewear",
            children: [
              { name: "American Football Pants" },
              {
                name: "Bicycle Activewear",
                children: [
                  { name: "Bicycle Bibs" },
                  { name: "Bicycle Jerseys" },
                  { name: "Bicycle Shorts & Briefs" },
                  { name: "Bicycle Skinsuits" },
                  { name: "Bicycle Tights" },
                ],
              },
              { name: "Boxing Shorts" },
              { name: "Dance Dresses, Skirts & Costumes" },
              {
                name: "Hunting Clothing",
                children: [
                  { name: "Ghillie Suits" },
                  { name: "Hunting & Fishing Vests" },
                  { name: "Hunting & Tactical Pants" },
                ],
              },
              { name: "Martial Arts Shorts" },
              {
                name: "Motorcycle Protective Clothing",
                children: [
                  { name: "Motorcycle Jackets" },
                  { name: "Motorcycle Pants" },
                  { name: "Motorcycle Suits" },
                ],
              },
              { name: "Paintball Clothing" },
            ],
          },
          {
            name: "Baby & Toddler Clothing",
            children: [
              { name: "Baby & Toddler Bottoms" },
              { name: "Baby & Toddler Diaper Covers" },
              { name: "Baby & Toddler Dresses" },
              { name: "Baby & Toddler Outerwear" },
              { name: "Baby & Toddler Outfits" },
              { name: "Baby & Toddler Sleepwear" },
              { name: "Baby & Toddler Socks & Tights" },
              { name: "Baby & Toddler Swimwear" },
              { name: "Baby & Toddler Tops" },
              { name: "Baby One-Pieces" },
              { name: "Toddler Underwear" },
            ],
          },
          { name: "Dresses" },
          {
            name: "One-Pieces",
            children: [
              { name: "Jumpsuits & Rompers" },
              { name: "Leotards & Unitards" },
              { name: "Overalls" },
            ],
          },
          {
            name: "Outerwear",
            children: [
              { name: "Chaps" },
              { name: "Coats & Jackets" },
              { name: "Rain Pants" },
              { name: "Rain Suits" },
              { name: "Snow Pants & Suits" },
              { name: "Vests" },
            ],
          },
          { name: "Outfit Sets" },
          { name: "Pants" },
          { name: "Shirts & Tops" },
          { name: "Shorts" },
          {
            name: "Skirts",
            children: [
              { name: "Knee-Length Skirts" },
              { name: "Long Skirts" },
              { name: "Mini Skirts" },
            ],
          },
          { name: "Skorts" },
          {
            name: "Sleepwear & Loungewear",
            children: [
              { name: "Loungewear" },
              { name: "Nightgowns" },
              { name: "Pajamas" },
              { name: "Robes" },
            ],
          },
          {
            name: "Suits",
            children: [
              { name: "Pant Suits" },
              { name: "Skirt Suits" },
              { name: "Tuxedos" },
            ],
          },
          { name: "Swimwear" },
          {
            name: "Traditional & Ceremonial Clothing",
            children: [
              { name: "Dirndls" },
              { name: "Hakama Trousers" },
              { name: "Japanese Black Formal Wear" },
              {
                name: "Kimono Outerwear",
                children: [{ name: "Haori Jackets" }, { name: "Kimono Coats" }],
              },
              {
                name: "Kimonos",
                children: [
                  { name: "Bridal Kimonos" },
                  { name: "Casual Kimonos" },
                  { name: "Furisode Kimonos" },
                  { name: "Iromuji Kimonos" },
                  { name: "Komon Kimonos" },
                  { name: "Tomesode & Houmongi Kimonos" },
                ],
              },
              {
                name: "Religious Ceremonial Clothing",
                children: [{ name: "Baptism & Communion Dresses" }],
              },
              { name: "Saris & Lehengas" },
              { name: "Traditional Leather Pants" },
              { name: "Yukata" },
            ],
          },
          {
            name: "Underwear & Socks",
            children: [
              {
                name: "Bra Accessories",
                children: [
                  { name: "Bra Strap Pads" },
                  { name: "Bra Straps & Extenders" },
                  { name: "Breast Enhancing Inserts" },
                  { name: "Breast Petals & Concealers" },
                ],
              },
              { name: "Bras" },
              { name: "Hosiery" },
              { name: "Jock Straps" },
              { name: "Lingerie" },
              {
                name: "Lingerie Accessories",
                children: [{ name: "Garter Belts" }, { name: "Garters" }],
              },
              { name: "Long Johns" },
              { name: "Petticoats & Pettipants" },
              { name: "Shapewear" },
              { name: "Socks" },
              { name: "Undershirts" },
              { name: "Underwear" },
              { name: "Underwear Slips" },
            ],
          },
          {
            name: "Uniforms",
            children: [
              { name: "Contractor Pants & Coveralls" },
              { name: "Flight Suits" },
              {
                name: "Food Service Uniforms",
                children: [
                  { name: "Chef's Hats" },
                  { name: "Chef's Jackets" },
                  { name: "Chef's Pants" },
                ],
              },
              { name: "Military Uniforms" },
              { name: "School Uniforms" },
              { name: "Security Uniforms" },
              {
                name: "Sports Uniforms",
                children: [
                  { name: "American Football Uniforms" },
                  { name: "Baseball Uniforms" },
                  { name: "Basketball Uniforms" },
                  { name: "Cheerleading Uniforms" },
                  { name: "Cricket Uniforms" },
                  { name: "Hockey Uniforms" },
                  { name: "Martial Arts Uniforms" },
                  { name: "Officiating Uniforms" },
                  { name: "Soccer Uniforms" },
                  { name: "Softball Uniforms" },
                  { name: "Wrestling Uniforms" },
                ],
              },
              { name: "White Coats" },
            ],
          },
          {
            name: "Wedding & Bridal Party Dresses",
            children: [{ name: "Bridal Party Dresses" }, { name: "Wedding Dresses" }],
          },
        ],
      },
      {
        name: "Clothing Accessories",
        children: [
          { name: "Arm Warmers & Sleeves" },
          {
            name: "Baby & Toddler Clothing Accessories",
            children: [
              { name: "Baby & Toddler Belts" },
              { name: "Baby & Toddler Gloves & Mittens" },
              { name: "Baby & Toddler Hats" },
              { name: "Baby Protective Wear" },
            ],
          },
          { name: "Balaclavas" },
          {
            name: "Bandanas & Headties",
            children: [{ name: "Bandanas" }, { name: "Hair Care Wraps" }],
          },
          { name: "Belt Buckles" },
          { name: "Belts" },
          {
            name: "Bridal Accessories",
            children: [{ name: "Bridal Veils" }],
          },
          { name: "Button Studs" },
          { name: "Collar Stays" },
          { name: "Cufflinks" },
          { name: "Decorative Fans" },
          { name: "Earmuffs" },
          { name: "Gloves & Mittens" },
          {
            name: "Hair Accessories",
            children: [
              { name: "Hair Bun & Volume Shapers" },
              { name: "Hair Combs" },
              { name: "Hair Extensions" },
              { name: "Hair Forks & Sticks" },
              { name: "Hair Nets" },
              {
                name: "Hair Pins, Claws & Clips",
                children: [
                  { name: "Barrettes" },
                  { name: "Hair Claws & Clips" },
                  { name: "Hair Pins" },
                ],
              },
              { name: "Hair Wreaths" },
              { name: "Headbands" },
              { name: "Ponytail Holders" },
              { name: "Tiaras" },
              {
                name: "Wig Accessories",
                children: [{ name: "Wig Caps" }, { name: "Wig Glue & Tape" }],
              },
              { name: "Wigs" },
            ],
          },
          { name: "Hand Muffs" },
          { name: "Handkerchiefs" },
          { name: "Hats" },
          {
            name: "Headwear",
            children: [
              { name: "Fascinators" },
              { name: "Headdresses" },
              { name: "Turbans" },
            ],
          },
          { name: "Leg Warmers" },
          { name: "Leis" },
          { name: "Maternity Belts & Support Bands" },
          { name: "Neck Gaiters" },
          { name: "Neckties" },
          { name: "Pinback Buttons" },
          { name: "Sashes" },
          {
            name: "Scarves & Shawls",
            children: [{ name: "Scarves" }, { name: "Shawls" }],
          },
          { name: "Sunglasses" },
          { name: "Suspenders" },
          { name: "Tie Clips" },
          {
            name: "Traditional Clothing Accessories",
            children: [
              { name: "Kimono Underclothes" },
              { name: "Obi Accessories" },
              { name: "Obis" },
              { name: "Tabi Socks" },
            ],
          },
          { name: "Wristbands" },
        ],
      },
      {
        name: "Costumes & Accessories",
        children: [
          {
            name: "Costume Accessories",
            children: [
              { name: "Bald Caps" },
              { name: "Costume Accessory Sets" },
              { name: "Costume Capes" },
              { name: "Costume Gloves" },
              { name: "Costume Hats" },
              { name: "Costume Special Effects" },
              { name: "Costume Tobacco Products" },
              { name: "Pretend Jewelry" },
            ],
          },
          { name: "Costume Shoes" },
          { name: "Costumes" },
          { name: "Masks" },
        ],
      },
      {
        name: "Handbag & Wallet Accessories",
        children: [
          { name: "Checkbook Covers" },
          { name: "Keychains" },
          { name: "Lanyards" },
          { name: "Wallet Chains" },
        ],
      },
      {
        name: "Handbags, Wallets & Cases",
        children: [
          { name: "Badge & Pass Holders" },
          { name: "Business Card Cases" },
          { name: "Handbags" },
          { name: "Wallets & Money Clips" },
        ],
      },
      {
        name: "Jewelry",
        children: [
          { name: "Anklets" },
          { name: "Body Jewelry" },
          { name: "Bracelets" },
          { name: "Brooches & Lapel Pins" },
          { name: "Charms & Pendants" },
          { name: "Earrings" },
          { name: "Jewelry Sets" },
          { name: "Necklaces" },
          { name: "Rings" },
          {
            name: "Watch Accessories",
            children: [
              { name: "Watch Bands" },
              { name: "Watch Stickers & Decals" },
              { name: "Watch Winders" },
            ],
          },
          { name: "Watches" },
        ],
      },
      {
        name: "Shoe Accessories",
        children: [
          { name: "Boot Liners" },
          { name: "Gaiters" },
          { name: "Shoe Covers" },
          { name: "Shoelaces" },
          { name: "Spurs" },
        ],
      },
      { name: "Shoes" },
    ],
  },
  {
    name: "Arts & Entertainment",
    children: [
      { name: "Event Tickets" },
      {
        name: "Hobbies & Creative Arts",
        children: [
          {
            name: "Arts & Crafts",
            children: [
              {
                name: "Art & Craft Kits",
                children: [
                  { name: "Candle Making Kits" },
                  { name: "Drawing & Painting Kits" },
                  { name: "Fabric Repair Kits" },
                  { name: "Incense Making Kits" },
                  { name: "Jewelry Making Kits" },
                  { name: "Mosaic Kits" },
                  { name: "Needlecraft Kits" },
                  { name: "Scrapbooking & Stamping Kits" },
                  { name: "Toy Craft Kits" },
                ],
              },
              {
                name: "Art & Crafting Materials",
                children: [
                  {
                    name: "Art & Craft Paper",
                    children: [
                      {
                        name: "Cardstock & Scrapbooking Paper",
                        children: [
                          { name: "Cardstock" },
                          { name: "Scrapbooking Paper" },
                        ],
                      },
                      { name: "Construction Paper" },
                      { name: "Craft Foil" },
                      { name: "Drawing & Painting Paper" },
                      { name: "Origami Paper" },
                      { name: "Transfer Paper" },
                      { name: "Vellum Paper" },
                    ],
                  },
                  {
                    name: "Craft Fasteners & Closures",
                    children: [
                      { name: "Buttons & Snaps" },
                      { name: "Clasps & Hooks" },
                      { name: "Eyelets & Grommets" },
                      { name: "Hook and Loop Fasteners" },
                      { name: "Zipper Pulls" },
                      { name: "Zippers" },
                    ],
                  },
                  {
                    name: "Craft Paint, Ink & Glaze",
                    children: [
                      { name: "Art & Craft Paint" },
                      { name: "Art Fixatives" },
                      { name: "Art Ink" },
                      { name: "Ceramic & Pottery Glazes" },
                      { name: "Craft Dyes" },
                      { name: "Ink Pads" },
                      { name: "Paint Mediums" },
                    ],
                  },
                  {
                    name: "Craft Shapes & Bases",
                    children: [
                      { name: "Craft Foam & Styrofoam" },
                      { name: "Craft Wood & Shapes" },
                      { name: "Papier Mache Shapes" },
                      { name: "Wreath & Floral Frames" },
                    ],
                  },
                  {
                    name: "Crafting Adhesives & Magnets",
                    children: [
                      { name: "Craft & Office Glue" },
                      { name: "Craft Magnets" },
                      { name: "Decorative Tape" },
                      { name: "Floral Tape" },
                      { name: "Fusible Tape" },
                    ],
                  },
                  {
                    name: "Crafting Fibers",
                    children: [
                      { name: "Jewelry & Beading Cord" },
                      { name: "Thread & Floss" },
                      { name: "Unspun Fiber" },
                      { name: "Yarn" },
                    ],
                  },
                  {
                    name: "Crafting Wire",
                    children: [
                      { name: "Craft Pipe Cleaners" },
                      { name: "Floral Wire" },
                      { name: "Jewelry & Beading Wire" },
                    ],
                  },
                  {
                    name: "Embellishments & Trims",
                    children: [
                      { name: "Appliques & Patches" },
                      { name: "Beads" },
                      { name: "Bows & Yo-Yos" },
                      { name: "Decorative Stickers" },
                      { name: "Elastic" },
                      { name: "Feathers" },
                      { name: "Jewelry Findings" },
                      { name: "Loose Stones" },
                      { name: "Rhinestones & Flatbacks" },
                      { name: "Ribbons & Trim" },
                      { name: "Sequins & Glitter" },
                      { name: "Sew-in Labels" },
                    ],
                  },
                  { name: "Embossing Powder" },
                  {
                    name: "Filling & Padding Material",
                    children: [
                      { name: "Batting & Stuffing" },
                      { name: "Filling Pellets" },
                      { name: "Pillow Forms" },
                    ],
                  },
                  { name: "Leather & Vinyl" },
                  {
                    name: "Pottery & Sculpting Materials",
                    children: [
                      {
                        name: "Clay & Modeling Dough",
                        children: [{ name: "Clay" }, { name: "Modeling Dough" }],
                      },
                      { name: "Papier Mache Mixes" },
                      { name: "Plaster Gauze" },
                      { name: "Pottery Slips" },
                    ],
                  },
                  { name: "Raw Candle Wax" },
                  {
                    name: "Textiles",
                    children: [
                      {
                        name: "Crafting Canvas",
                        children: [
                          { name: "Needlecraft Canvas" },
                          { name: "Painting Canvas" },
                          { name: "Plastic Canvas" },
                        ],
                      },
                      { name: "Fabric" },
                      { name: "Interfacing" },
                      { name: "Printable Fabric" },
                    ],
                  },
                  { name: "Wick Tabs" },
                  { name: "Wicks" },
                ],
              },
              {
                name: "Art & Crafting Tool Accessories",
                children: [
                  { name: "Craft Knife Blades" },
                  { name: "Craft Machine Cases & Covers" },
                  { name: "Sewing Machine Extension Tables" },
                  { name: "Sewing Machine Feet" },
                  { name: "Sewing Machine Replacement Parts" },
                  { name: "Spinning Wheel Accessories" },
                  { name: "Stamp Blocks" },
                ],
              },
              {
                name: "Art & Crafting Tools",
                children: [
                  { name: "Blocking Mats" },
                  { name: "Blocking Wires" },
                  {
                    name: "Color Mixing Tools",
                    children: [{ name: "Palette Knives" }, { name: "Palettes" }],
                  },
                  {
                    name: "Craft Cutting & Embossing Tools",
                    children: [
                      { name: "Craft & Office Scissors" },
                      { name: "Craft Cutters & Embossers" },
                      { name: "Craft Knives" },
                      { name: "Craft Scoring Tools" },
                      { name: "Embossing Heat Tools" },
                      { name: "Embossing Pens & Styluses" },
                      { name: "Seam Rippers" },
                      { name: "Thread & Yarn Cutters" },
                    ],
                  },
                  { name: "Craft Decoration Makers" },
                  {
                    name: "Craft Measuring & Marking Tools",
                    children: [
                      { name: "Art Brushes" },
                      { name: "Brayer Rollers" },
                      { name: "Decorative Stamps" },
                      { name: "Drafting Compasses" },
                      { name: "Screen Printing Squeegees" },
                      { name: "Stencil Machines" },
                      { name: "Stencils & Die Cuts" },
                      { name: "Stitch Markers & Counters" },
                      { name: "Textile Art Gauges & Rulers" },
                      { name: "Wood Burning Tools" },
                    ],
                  },
                  { name: "Cutting Mats" },
                  { name: "Dress Forms" },
                  { name: "Felting Pads & Mats" },
                  { name: "Frames, Hoops & Stretchers" },
                  { name: "Glue Guns" },
                  { name: "Light Boxes" },
                  {
                    name: "Needles & Hooks",
                    children: [
                      { name: "Crochet Hooks" },
                      { name: "Hand-Sewing Needles" },
                      { name: "Knitting Needles" },
                      { name: "Latch & Locker Hooks" },
                      { name: "Sewing Machine Needles" },
                    ],
                  },
                  { name: "Safety Pins" },
                  { name: "Straight Pins" },
                  {
                    name: "Textile Craft Machines",
                    children: [
                      { name: "Felting Needles & Machines" },
                      { name: "Hand Looms" },
                      { name: "Mechanical Looms" },
                      { name: "Sewing Machines" },
                      { name: "Spinning Wheels" },
                    ],
                  },
                  {
                    name: "Thimbles & Sewing Palms",
                    children: [{ name: "Sewing Palms" }, { name: "Thimbles" }],
                  },
                  {
                    name: "Thread & Yarn Tools",
                    children: [
                      { name: "Fiber Cards & Brushes" },
                      { name: "Hand Spindles" },
                      { name: "Needle Threaders" },
                      { name: "Thread & Yarn Guides" },
                      { name: "Thread & Yarn Spools" },
                      { name: "Thread, Yarn & Bobbin Winders" },
                      { name: "Weaving Beaters" },
                      { name: "Weaving Shuttles" },
                    ],
                  },
                ],
              },
              {
                name: "Craft Organization",
                children: [
                  { name: "Needle, Pin & Hook Organizers" },
                  { name: "Sewing Baskets & Kits" },
                  { name: "Thread & Yarn Organizers" },
                ],
              },
              {
                name: "Crafting Patterns & Molds",
                children: [
                  { name: "Beading Patterns" },
                  { name: "Craft Molds" },
                  { name: "Felting Molds" },
                  { name: "Needlecraft Patterns" },
                  { name: "Sewing Patterns" },
                ],
              },
            ],
          },
          {
            name: "Collectibles",
            children: [
              { name: "Autographs" },
              {
                name: "Collectible Coins & Currency",
                children: [
                  { name: "Collectible Banknotes" },
                  { name: "Collectible Coins" },
                ],
              },
              { name: "Collectible Trading Cards" },
              {
                name: "Collectible Weapons",
                children: [
                  { name: "Collectible Guns" },
                  { name: "Collectible Knives" },
                  { name: "Collectible Swords" },
                  { name: "Sword Stands & Displays" },
                ],
              },
              { name: "Postage Stamps" },
              { name: "Rocks & Fossils" },
              { name: "Scale Model Accessories" },
              { name: "Scale Models" },
              { name: "Seal Stamps" },
              {
                name: "Sports Collectibles",
                children: [
                  { name: "Autographed Sports Paraphernalia" },
                  { name: "Sports Fan Accessories" },
                ],
              },
              { name: "Vintage Advertisements" },
            ],
          },
          {
            name: "Homebrewing & Winemaking Supplies",
            children: [
              { name: "Beer Brewing Grains & Malts" },
              { name: "Bottling Bottles" },
              { name: "Homebrewing & Winemaking Kits" },
              { name: "Wine Making" },
            ],
          },
          { name: "Juggling" },
          { name: "Magic & Novelties" },
          {
            name: "Model Making",
            children: [
              { name: "Model Rocketry" },
              { name: "Model Train Accessories" },
              { name: "Model Trains & Train Sets" },
              { name: "Scale Model Kits" },
            ],
          },
          {
            name: "Musical Instrument & Orchestra Accessories",
            children: [
              { name: "Brass Instrument Accessories" },
              { name: "Conductor Batons" },
              { name: "Electronic Tuners" },
              { name: "Metronomes" },
              { name: "Music Benches & Stools" },
              { name: "Music Lyres & Flip Folders" },
              { name: "Music Stand Accessories" },
              { name: "Music Stands" },
              { name: "Musical Instrument Amplifier Accessories" },
              { name: "Musical Instrument Amplifiers" },
              { name: "Musical Keyboard Accessories" },
              { name: "Musical Keyboards" },
              { name: "Percussion Accessories" },
              { name: "String Instrument Accessories" },
              { name: "Woodwind Instrument Accessories" },
            ],
          },
          {
            name: "Musical Instruments",
            children: [
              { name: "Accordions & Concertinas" },
              { name: "Bagpipes" },
              { name: "Brass Instruments" },
              { name: "Electronic Musical Instruments" },
              { name: "Percussion" },
              { name: "Pianos" },
              { name: "String Instruments" },
              { name: "Woodwinds" },
            ],
          },
        ],
      },
      {
        name: "Party & Celebration",
        children: [
          {
            name: "Gift Giving",
            children: [
              { name: "Corsage & Boutonnière Pins" },
              { name: "Corsages & Boutonnières" },
              { name: "Fresh Cut Flowers" },
              { name: "Gift Cards & Certificates" },
              { name: "Gift Wrapping" },
              { name: "Greeting & Note Cards" },
            ],
          },
          {
            name: "Party Supplies",
            children: [
              { name: "Advice Cards" },
              { name: "Balloon Kits" },
              { name: "Balloons" },
              { name: "Banners" },
              { name: "Birthday Candles" },
              { name: "Chair Sashes" },
              { name: "Cocktail Decorations" },
              { name: "Confetti" },
              { name: "Decorative Pom-Poms" },
              { name: "Drinking Games" },
              { name: "Drinking Straws & Stirrers" },
              { name: "Envelope Seals" },
              { name: "Event Programs" },
              { name: "Fireworks & Firecrackers" },
              { name: "Inflatable Party Decorations" },
              { name: "Invitations" },
              { name: "Noisemakers & Party Blowers" },
              { name: "Party Favors" },
              { name: "Party Games" },
              { name: "Party Hats" },
              { name: "Party Streamers & Curtains" },
              { name: "Party Supply Kits" },
              { name: "Piñatas" },
              { name: "Place Card Holders" },
              { name: "Place Cards" },
              { name: "Response Cards" },
              { name: "Sparklers" },
              { name: "Special Occasion Card Boxes & Holders" },
              { name: "Spray String" },
            ],
          },
          {
            name: "Special Effects",
            children: [
              { name: "Disco Balls" },
              { name: "Fog Machines" },
              { name: "Special Effects Controllers" },
              { name: "Special Effects Light Stands" },
              { name: "Special Effects Lighting" },
            ],
          },
          {
            name: "Trophies & Awards",
            children: [
              { name: "Award Certificates" },
              { name: "Award Pins & Medals" },
              { name: "Award Plaques" },
              { name: "Award Ribbons" },
              { name: "Trophies" },
            ],
          },
        ],
      },
    ],
  },
  {
    name: "Baby & Toddler",
    children: [
      {
        name: "Baby Bathing",
        children: [{ name: "Baby Bathtubs & Bath Seats" }, { name: "Shower Visors" }],
      },
      { name: "Baby Gift Sets" },
      {
        name: "Baby Health",
        children: [
          { name: "Baby Health & Grooming Kits" },
          { name: "Nasal Aspirators" },
          { name: "Pacifier Clips & Holders" },
          { name: "Pacifier Wipes" },
          { name: "Pacifiers & Teethers" },
        ],
      },
      {
        name: "Baby Safety",
        children: [
          { name: "Baby & Pet Gate Accessories" },
          { name: "Baby & Pet Gates" },
          { name: "Baby Monitors" },
          { name: "Baby Safety Harnesses & Leashes" },
          { name: "Baby Safety Locks & Guards" },
          { name: "Baby Safety Rails" },
        ],
      },
      {
        name: "Baby Toys & Activity Equipment",
        children: [
          { name: "Alphabet Toys" },
          { name: "Baby Activity Toys" },
          { name: "Baby Bouncers & Rockers" },
          { name: "Baby Jumpers & Swings" },
          { name: "Baby Mobile Accessories" },
          { name: "Baby Mobiles" },
          { name: "Baby Soothers" },
          { name: "Baby Walkers & Entertainers" },
          {
            name: "Play Mats & Gyms",
            children: [{ name: "Play Gyms" }, { name: "Play Mats" }],
          },
          { name: "Play Yards" },
          { name: "Push & Pull Toys" },
          { name: "Rattles" },
          { name: "Sorting & Stacking Toys" },
        ],
      },
      {
        name: "Baby Transport",
        children: [
          { name: "Baby & Toddler Car Seats" },
          { name: "Baby Carriers" },
          { name: "Baby Strollers" },
        ],
      },
      {
        name: "Baby Transport Accessories",
        children: [
          { name: "Baby & Toddler Car Seat Accessories" },
          { name: "Baby Carrier Accessories" },
          { name: "Baby Stroller Accessories" },
          { name: "Baby Transport Liners & Sacks" },
          { name: "Shopping Cart & High Chair Covers" },
        ],
      },
      {
        name: "Diapering",
        children: [
          { name: "Baby Wipe Dispensers & Warmers" },
          { name: "Baby Wipes" },
          { name: "Changing Mat & Tray Covers" },
          { name: "Changing Mats & Trays" },
          { name: "Diaper Kits" },
          { name: "Diaper Liners" },
          { name: "Diaper Organizers" },
          { name: "Diaper Pail Accessories" },
          { name: "Diaper Pails" },
          { name: "Diaper Rash Treatments" },
          { name: "Diaper Wet Bags" },
          { name: "Diapers" },
        ],
      },
      {
        name: "Nursing & Feeding",
        children: [
          {
            name: "Baby & Toddler Food",
            children: [
              { name: "Baby Cereal" },
              { name: "Baby Drinks" },
              { name: "Baby Food" },
              { name: "Baby Formula" },
              { name: "Baby Snacks" },
              { name: "Toddler Nutrition Drinks & Shakes" },
            ],
          },
          {
            name: "Baby Bottle Nipples & Liners",
            children: [{ name: "Baby Bottle Liners" }, { name: "Baby Bottle Nipples" }],
          },
          { name: "Baby Bottles" },
          { name: "Baby Care Timers" },
          { name: "Bibs" },
          { name: "Bottle Warmers & Sterilizers" },
          { name: "Breast Milk Storage Containers" },
          { name: "Breast Pump Accessories" },
          { name: "Breast Pumps" },
          { name: "Burp Cloths" },
          { name: "Nursing Covers" },
          { name: "Nursing Pads & Shields" },
          { name: "Nursing Pillow Covers" },
          { name: "Nursing Pillows" },
          { name: "Sippy Cups" },
        ],
      },
      {
        name: "Potty Training",
        children: [{ name: "Potty Seats" }, { name: "Potty Training Kits" }],
      },
      {
        name: "Swaddling & Receiving Blankets",
        children: [{ name: "Receiving Blankets" }, { name: "Swaddling Blankets" }],
      },
    ],
  },
  {
    name: "Business & Industrial",
    children: [
      {
        name: "Advertising & Marketing",
        children: [
          { name: "Brochures" },
          { name: "Trade Show Counters" },
          { name: "Trade Show Displays" },
        ],
      },
      {
        name: "Agriculture",
        children: [
          {
            name: "Animal Husbandry",
            children: [
              { name: "Egg Incubators" },
              {
                name: "Livestock Feed",
                children: [
                  { name: "Cattle Feed" },
                  { name: "Chicken Feed" },
                  { name: "Goat & Sheep Feed" },
                  { name: "Mixed Herd Feed" },
                  { name: "Pig Feed" },
                ],
              },
              { name: "Livestock Feeders & Waterers" },
              { name: "Livestock Halters" },
            ],
          },
        ],
      },
      {
        name: "Automation Control Components",
        children: [
          { name: "Programmable Logic Controllers" },
          { name: "Variable Frequency & Adjustable Speed Drives" },
        ],
      },
      {
        name: "Construction",
        children: [{ name: "Surveying" }, { name: "Traffic Cones & Barrels" }],
      },
      {
        name: "Dentistry",
        children: [
          { name: "Dental Cement" },
          {
            name: "Dental Tools",
            children: [
              { name: "Dappen Dishes" },
              { name: "Dental Mirrors" },
              { name: "Dental Tool Sets" },
              { name: "Prophy Cups" },
              { name: "Prophy Heads" },
            ],
          },
          { name: "Prophy Paste" },
        ],
      },
      { name: "Film & Television" },
      {
        name: "Finance & Insurance",
        children: [{ name: "Bullion" }],
      },
      {
        name: "Food Service",
        children: [
          { name: "Bakery Boxes" },
          { name: "Bus Tubs" },
          { name: "Check Presenters" },
          { name: "Concession Food Containers" },
          { name: "Disposable Lids" },
          {
            name: "Disposable Serveware",
            children: [{ name: "Disposable Serving Trays" }],
          },
          {
            name: "Disposable Tableware",
            children: [
              { name: "Disposable Bowls" },
              { name: "Disposable Cups" },
              { name: "Disposable Cutlery" },
              { name: "Disposable Plates" },
            ],
          },
          { name: "Food Service Baskets" },
          { name: "Food Service Carts" },
          { name: "Food Washers & Dryers" },
          { name: "Hot Dog Rollers" },
          { name: "Ice Bins" },
          { name: "Plate & Dish Warmers" },
          { name: "Sneeze Guards" },
          { name: "Take-Out Containers" },
          { name: "Tilt Skillets" },
          { name: "Vending Machines" },
        ],
      },
      { name: "Forestry & Logging" },
      {
        name: "Hairdressing & Cosmetology",
        children: [
          { name: "Hairdressing Capes & Neck Covers" },
          { name: "Pedicure Chairs" },
          { name: "Salon Chairs" },
        ],
      },
      {
        name: "Heavy Machinery",
        children: [{ name: "Chippers" }],
      },
      { name: "Hotel & Hospitality" },
      {
        name: "Industrial Storage",
        children: [
          { name: "Industrial Cabinets" },
          { name: "Industrial Shelving" },
          { name: "Shipping Containers" },
          { name: "Wire Partitions, Enclosures & Doors" },
        ],
      },
      { name: "Industrial Storage Accessories" },
      { name: "Janitorial Carts & Caddies" },
      {
        name: "Law Enforcement",
        children: [{ name: "Cuffs" }, { name: "Metal Detectors" }],
      },
      { name: "Manufacturing" },
      {
        name: "Material Handling",
        children: [
          { name: "Conveyors" },
          {
            name: "Lifts & Hoists",
            children: [
              { name: "Hoists, Cranes & Trolleys" },
              { name: "Jacks & Lift Trucks" },
              { name: "Personnel Lifts" },
              { name: "Pulleys, Blocks & Sheaves" },
              { name: "Winches" },
            ],
          },
          { name: "Pallets & Loading Platforms" },
        ],
      },
      {
        name: "Medical",
        children: [
          { name: "Hospital Curtains" },
          { name: "Hospital Gowns" },
          { name: "Medical Bedding" },
          { name: "Medical Equipment" },
          { name: "Medical Furniture" },
          { name: "Medical Instruments" },
          { name: "Medical Supplies" },
          { name: "Medical Teaching Equipment" },
          { name: "Scrub Caps" },
          { name: "Scrubs" },
          { name: "Surgical Gowns" },
        ],
      },
      { name: "Mining & Quarrying" },
      {
        name: "Piercing & Tattooing",
        children: [
          {
            name: "Piercing Supplies",
            children: [{ name: "Piercing Needles" }],
          },
          {
            name: "Tattooing Supplies",
            children: [
              { name: "Tattoo Cover-Ups" },
              { name: "Tattooing Inks" },
              { name: "Tattooing Machines" },
              { name: "Tattooing Needles" },
            ],
          },
        ],
      },
      {
        name: "Retail",
        children: [
          { name: "Clothing Display Racks" },
          { name: "Display Mannequins" },
          { name: "Mannequin Parts" },
          { name: "Money Handling" },
          { name: "Paper & Plastic Shopping Bags" },
          { name: "Pricing Guns" },
          { name: "Retail Display Cases" },
          { name: "Retail Display Props & Models" },
        ],
      },
      {
        name: "Science & Laboratory",
        children: [
          { name: "Biochemicals" },
          { name: "Dissection Kits" },
          { name: "Laboratory Chemicals" },
          { name: "Laboratory Equipment" },
          { name: "Laboratory Specimens" },
          { name: "Laboratory Supplies" },
        ],
      },
      {
        name: "Signage",
        children: [
          { name: "Business Hour Signs" },
          { name: "Digital Signs" },
          { name: "Electric Signs" },
          { name: "Emergency & Exit Signs" },
          { name: "Facility Identification Signs" },
          { name: "Open & Closed Signs" },
          { name: "Parking Signs & Permits" },
          { name: "Policy Signs" },
          { name: "Retail & Sale Signs" },
          { name: "Road & Traffic Signs" },
          { name: "Safety & Warning Signs" },
          { name: "Security Signs" },
          { name: "Sidewalk & Yard Signs" },
        ],
      },
      {
        name: "Work Safety Protective Gear",
        children: [
          { name: "Bullet Proof Vests" },
          { name: "Gas Mask & Respirator Accessories" },
          { name: "Hardhats" },
          { name: "Hazardous Material Suits" },
          { name: "Protective Aprons" },
          { name: "Protective Eyewear" },
          { name: "Protective Masks" },
          { name: "Safety Gloves" },
          { name: "Safety Knee Pads" },
          { name: "Welding Helmets" },
          { name: "Work Safety Harnesses" },
          { name: "Work Safety Tethers" },
        ],
      },
    ],
  },
  {
    name: "Cameras & Optics",
    children: [
      {
        name: "Camera & Optic Accessories",
        children: [
          { name: "Camera & Optic Replacement Cables" },
          { name: "Camera & Video Camera Lenses" },
          { name: "Camera Lens Accessories" },
          { name: "Camera Parts & Accessories" },
          { name: "Optic Accessories" },
          { name: "Tripod & Monopod Accessories" },
          { name: "Tripods & Monopods" },
        ],
      },
      {
        name: "Cameras",
        children: [
          { name: "Borescopes" },
          { name: "Digital Cameras" },
          { name: "Disposable Cameras" },
          { name: "Film Cameras" },
          { name: "Surveillance Cameras" },
          { name: "Trail Cameras" },
          { name: "Video Cameras" },
          { name: "Webcams" },
        ],
      },
      {
        name: "Optics",
        children: [
          { name: "Binoculars" },
          { name: "Monoculars" },
          { name: "Rangefinders" },
          { name: "Scopes" },
        ],
      },
      {
        name: "Photography",
        children: [
          { name: "Darkroom" },
          { name: "Lighting & Studio" },
          { name: "Photo Mounting Supplies" },
          { name: "Photo Negative & Slide Storage" },
        ],
      },
    ],
  },
  {
    name: "Electronics",
    children: [
      {
        name: "Arcade Equipment",
        children: [
          { name: "Basketball Arcade Games" },
          { name: "Pinball Machine Accessories" },
          { name: "Pinball Machines" },
          { name: "Skee-Ball Machines" },
          { name: "Video Game Arcade Cabinet Accessories" },
          { name: "Video Game Arcade Cabinets" },
        ],
      },
      {
        name: "Audio",
        children: [
          { name: "Audio Accessories" },
          { name: "Audio Components" },
          { name: "Audio Players & Recorders" },
          { name: "Bullhorns" },
          { name: "DJ & Specialty Audio" },
          { name: "Public Address Systems" },
          { name: "Stage Equipment" },
        ],
      },
      {
        name: "Circuit Boards & Components",
        children: [
          { name: "Circuit Board Accessories" },
          { name: "Circuit Decoders & Encoders" },
          { name: "Circuit Prototyping" },
          { name: "Electronic Filters" },
          { name: "Passive Circuit Components" },
          { name: "Printed Circuit Boards" },
          { name: "Semiconductors" },
        ],
      },
      {
        name: "Communications",
        children: [
          { name: "Answering Machines" },
          { name: "Caller IDs" },
          { name: "Communication Radio Accessories" },
          { name: "Communication Radios" },
          { name: "Intercom Accessories" },
          { name: "Intercoms" },
          { name: "Pagers" },
          { name: "Telephony" },
          { name: "Video Conferencing" },
        ],
      },
      {
        name: "Components",
        children: [
          { name: "Accelerometers" },
          { name: "Converters" },
          { name: "Electronics Component Connectors" },
          { name: "Modulators" },
          { name: "Splitters" },
        ],
      },
      {
        name: "Computers",
        children: [
          { name: "Barebone Computers" },
          { name: "Computer Servers" },
          { name: "Desktop Computers" },
          { name: "Handheld Devices" },
          { name: "Interactive Kiosks" },
          { name: "Laptops" },
          { name: "Smart Glasses" },
          { name: "Tablet Computers" },
          { name: "Thin & Zero Clients" },
          { name: "Touch Table Computers" },
        ],
      },
      {
        name: "Electronics Accessories",
        children: [
          { name: "Adapters" },
          { name: "Antenna Accessories" },
          { name: "Antennas" },
          { name: "Audio & Video Splitters & Switches" },
          { name: "Blank Media" },
          { name: "Cable Management" },
          { name: "Cables" },
          { name: "Computer Accessories" },
          { name: "Computer Components" },
          { name: "Electronics Cleaners" },
          { name: "Electronics Films & Shields" },
          { name: "Memory" },
          { name: "Memory Accessories" },
          { name: "Mobile Phone & Tablet Tripods & Monopods" },
          { name: "Power" },
          { name: "Remote Controls" },
          { name: "Signal Boosters" },
          { name: "Signal Jammers" },
        ],
      },
      {
        name: "GPS Accessories",
        children: [{ name: "GPS Cases" }, { name: "GPS Mounts" }],
      },
      { name: "GPS Navigation Systems" },
      { name: "GPS Tracking Devices" },
      {
        name: "Marine Electronics",
        children: [
          { name: "Fish Finders" },
          { name: "Marine Audio & Video Receivers" },
          { name: "Marine Chartplotters & GPS" },
          { name: "Marine Radar" },
          { name: "Marine Radios" },
          { name: "Marine Speakers" },
        ],
      },
      {
        name: "Networking",
        children: [
          { name: "Bridges & Routers" },
          { name: "Concentrators & Multiplexers" },
          { name: "Hubs & Switches" },
          { name: "Modem Accessories" },
          { name: "Modems" },
          { name: "Network Cards & Adapters" },
          { name: "Network Security & Firewall Devices" },
          { name: "Power Over Ethernet Adapters" },
          { name: "Print Servers" },
          { name: "Repeaters & Transceivers" },
        ],
      },
      {
        name: "Print, Copy, Scan & Fax",
        children: [
          { name: "3D Printer Accessories" },
          { name: "3D Printers" },
          { name: "Printer, Copier & Fax Machine Accessories" },
          { name: "Printers, Copiers & Fax Machines" },
          { name: "Scanner Accessories" },
          { name: "Scanners" },
        ],
      },
      { name: "Radar Detectors" },
      { name: "Speed Radars" },
      { name: "Toll Collection Devices" },
      {
        name: "Video",
        children: [
          { name: "Computer Monitors" },
          { name: "Projectors" },
          { name: "Satellite & Cable TV" },
          { name: "Televisions" },
          { name: "Video Accessories" },
          { name: "Video Editing Hardware & Production Equipment" },
          { name: "Video Multiplexers" },
          { name: "Video Players & Recorders" },
          { name: "Video Servers" },
          { name: "Video Transmitters" },
        ],
      },
      {
        name: "Video Game Console Accessories",
        children: [
          { name: "Home Game Console Accessories" },
          { name: "Portable Game Console Accessories" },
        ],
      },
      { name: "Video Game Consoles" },
    ],
  },
  {
    name: "Food, Beverages & Tobacco",
    children: [
      {
        name: "Beverages",
        children: [
          { name: "Alcoholic Beverages" },
          { name: "Buttermilk" },
          { name: "Coffee" },
          { name: "Eggnog" },
          { name: "Fruit Flavored Drinks" },
          { name: "Hot Chocolate" },
          { name: "Juice" },
          { name: "Milk" },
          { name: "Non-Dairy Milk" },
          { name: "Powdered Beverage Mixes" },
          { name: "Soda" },
          { name: "Sports & Energy Drinks" },
          { name: "Tea & Infusions" },
          { name: "Vinegar Drinks" },
          { name: "Water" },
        ],
      },
      {
        name: "Food Items",
        children: [
          { name: "Bakery" },
          { name: "Candied & Chocolate Covered Fruit" },
          { name: "Candy & Chocolate" },
          { name: "Condiments & Sauces" },
          { name: "Cooking & Baking Ingredients" },
          { name: "Dairy Products" },
          { name: "Dips & Spreads" },
          { name: "Food Gift Baskets" },
          { name: "Frozen Desserts & Novelties" },
          { name: "Fruits & Vegetables" },
          { name: "Grains, Rice & Cereal" },
          { name: "Meat, Seafood & Eggs" },
          { name: "Nuts & Seeds" },
          { name: "Pasta & Noodles" },
          { name: "Prepared Foods" },
          { name: "Seasonings & Spices" },
          { name: "Snack Foods" },
          { name: "Soups & Broths" },
          { name: "Tofu, Soy & Vegetarian Products" },
        ],
      },
      {
        name: "Tobacco Products",
        children: [
          { name: "Chewing Tobacco" },
          { name: "Cigarettes" },
          { name: "Cigars" },
          { name: "Loose Tobacco" },
          { name: "Smoking Pipes" },
          { name: "Vaporizers & Electronic Cigarettes" },
        ],
      },
    ],
  },
  {
    name: "Furniture",
    children: [
      {
        name: "Baby & Toddler Furniture",
        children: [
          { name: "Baby & Toddler Furniture Sets" },
          { name: "Bassinet & Cradle Accessories" },
          { name: "Bassinets & Cradles" },
          { name: "Changing Tables" },
          { name: "Crib & Toddler Bed Accessories" },
          { name: "Cribs & Toddler Beds" },
          { name: "High Chair & Booster Seat Accessories" },
          { name: "High Chairs & Booster Seats" },
        ],
      },
      {
        name: "Beds & Accessories",
        children: [
          { name: "Bed & Bed Frame Accessories" },
          { name: "Beds & Bed Frames" },
          { name: "Headboards & Footboards" },
          { name: "Mattress Foundations" },
          { name: "Mattresses" },
        ],
      },
      {
        name: "Benches",
        children: [
          { name: "Kitchen & Dining Benches" },
          { name: "Storage & Entryway Benches" },
          { name: "Vanity Benches" },
        ],
      },
      {
        name: "Cabinets & Storage",
        children: [
          { name: "Armoires & Wardrobes" },
          { name: "Buffets & Sideboards" },
          { name: "China Cabinets & Hutches" },
          { name: "Dressers" },
          { name: "File Cabinets" },
          { name: "Ironing Centers" },
          { name: "Kitchen Cabinets" },
          { name: "Magazine Racks" },
          { name: "Media Storage Cabinets & Racks" },
          { name: "Storage Cabinets & Lockers" },
          { name: "Storage Chests" },
          { name: "Vanities" },
          { name: "Wine & Liquor Cabinets" },
          { name: "Wine Racks" },
        ],
      },
      {
        name: "Carts & Islands",
        children: [{ name: "Kitchen & Dining Carts" }, { name: "Kitchen Islands" }],
      },
      {
        name: "Chair Accessories",
        children: [{ name: "Hanging Chair Replacement Parts" }],
      },
      {
        name: "Chairs",
        children: [
          { name: "Arm Chairs, Recliners & Sleeper Chairs" },
          { name: "Bean Bag Chairs" },
          { name: "Chaises" },
          { name: "Electric Massaging Chairs" },
          { name: "Floor Chairs" },
          { name: "Folding Chairs & Stools" },
          { name: "Gaming Chairs" },
          { name: "Hanging Chairs" },
          { name: "Kitchen & Dining Room Chairs" },
          { name: "Rocking Chairs" },
          { name: "Slipper Chairs" },
          { name: "Table & Bar Stools" },
        ],
      },
      { name: "Entertainment Centers & TV Stands" },
      {
        name: "Furniture Sets",
        children: [
          { name: "Bathroom Furniture Sets" },
          { name: "Bedroom Furniture Sets" },
          { name: "Kitchen & Dining Furniture Sets" },
          { name: "Living Room Furniture Sets" },
        ],
      },
      { name: "Futon Frames" },
      { name: "Futon Pads" },
      { name: "Futons" },
      {
        name: "Office Furniture",
        children: [
          { name: "Desks" },
          { name: "Office Chairs" },
          { name: "Office Furniture Sets" },
          { name: "Workspace Tables" },
          { name: "Workstations & Cubicles" },
        ],
      },
      {
        name: "Office Furniture Accessories",
        children: [
          { name: "Desk Parts & Accessories" },
          { name: "Office Chair Accessories" },
          { name: "Workstation & Cubicle Accessories" },
        ],
      },
      { name: "Ottomans" },
      {
        name: "Outdoor Furniture",
        children: [
          { name: "Outdoor Beds" },
          { name: "Outdoor Furniture Sets" },
          { name: "Outdoor Ottomans" },
          { name: "Outdoor Seating" },
          { name: "Outdoor Storage Boxes" },
          { name: "Outdoor Tables" },
        ],
      },
      {
        name: "Outdoor Furniture Accessories",
        children: [{ name: "Outdoor Furniture Covers" }],
      },
      { name: "Room Divider Accessories" },
      { name: "Room Dividers" },
      {
        name: "Shelving",
        children: [{ name: "Bookcases & Standing Shelves" }, { name: "Wall Shelves & Ledges" }],
      },
      {
        name: "Shelving Accessories",
        children: [{ name: "Replacement Shelves" }],
      },
      {
        name: "Sofa Accessories",
        children: [{ name: "Chair & Sofa Supports" }, { name: "Sectional Sofa Units" }],
      },
      { name: "Sofas" },
      {
        name: "Table Accessories",
        children: [{ name: "Table Legs" }, { name: "Table Tops" }],
      },
      {
        name: "Tables",
        children: [
          { name: "Accent Tables" },
          { name: "Activity Tables" },
          { name: "Folding Tables" },
          { name: "Kitchen & Dining Room Tables" },
          { name: "Kotatsu" },
          { name: "Nightstands" },
          { name: "Poker & Game Tables" },
          { name: "Sewing Machine Tables" },
        ],
      },
    ],
  },
  {
    name: "Hardware",
    children: [
      {
        name: "Building Consumables",
        children: [
          { name: "Chemicals" },
          { name: "Hardware Glue & Adhesives" },
          { name: "Hardware Tape" },
          { name: "Lubricants" },
          { name: "Masonry Consumables" },
          { name: "Painting Consumables" },
          { name: "Plumbing Primer" },
          { name: "Protective Coatings & Sealants" },
          { name: "Solder & Flux" },
          { name: "Solvents, Strippers & Thinners" },
          { name: "Wall Patching Compounds & Plaster" },
        ],
      },
      {
        name: "Building Materials",
        children: [
          { name: "Countertops" },
          { name: "Door Hardware" },
          { name: "Doors" },
          { name: "Drywall" },
          { name: "Flooring & Carpet" },
          { name: "Glass" },
          { name: "Handrails & Railing Systems" },
          { name: "Hatches" },
          { name: "Insulation" },
          { name: "Lumber & Sheet Stock" },
          { name: "Molding" },
          { name: "Rebar & Remesh" },
          { name: "Roofing" },
          { name: "Shutters" },
          { name: "Siding" },
          { name: "Sound Dampening Panels & Foam" },
          { name: "Staircases" },
          { name: "Wall & Ceiling Tile" },
          { name: "Wall Paneling" },
          { name: "Weather Stripping & Weatherization Supplies" },
          { name: "Window Hardware" },
          { name: "Windows" },
        ],
      },
      {
        name: "Fencing & Barriers",
        children: [
          { name: "Fence & Gate Accessories" },
          { name: "Fence Panels" },
          { name: "Fence Pickets" },
          { name: "Fence Posts & Rails" },
          { name: "Garden Borders & Edging" },
          { name: "Gates" },
          { name: "Lattice" },
          { name: "Safety & Crowd Control Barriers" },
        ],
      },
      {
        name: "Fuel",
        children: [
          { name: "Home Heating Oil" },
          { name: "Kerosene" },
          { name: "Propane" },
        ],
      },
      { name: "Fuel Containers & Tanks" },
      {
        name: "Hardware Accessories",
        children: [
          { name: "Brackets & Reinforcement Braces" },
          { name: "Cabinet Hardware" },
          { name: "Casters" },
          { name: "Chain, Wire & Rope" },
          { name: "Coils" },
          { name: "Concrete Molds" },
          { name: "Dowel Pins & Rods" },
          { name: "Drawer Slides" },
          { name: "Drop Cloths" },
          { name: "Filters & Screens" },
          { name: "Flagging & Caution Tape" },
          { name: "Gas Hoses" },
          { name: "Ground Spikes" },
          { name: "Hardware Fasteners" },
          { name: "Hinges" },
          { name: "Hooks, Buckles & Fasteners" },
          { name: "Lubrication Hoses" },
          { name: "Metal Casting Molds" },
          { name: "Moving & Soundproofing Blankets & Covers" },
          { name: "Pneumatic Hoses" },
          { name: "Post Base Plates" },
          { name: "Springs" },
          { name: "Tarps" },
          { name: "Tool Storage & Organization" },
          { name: "Wall Jacks & Braces" },
        ],
      },
      {
        name: "Hardware Pumps",
        children: [
          { name: "Home Appliance Pumps" },
          { name: "Pool, Fountain & Pond Pumps" },
          { name: "Sprinkler, Booster & Irrigation System Pumps" },
          { name: "Sump, Sewage & Effluent Pumps" },
          { name: "Utility Pumps" },
          { name: "Well Pumps & Systems" },
        ],
      },
      {
        name: "Heating, Ventilation & Air Conditioning",
        children: [
          { name: "Air & Filter Dryers" },
          { name: "Air Ducts" },
          { name: "HVAC Controls" },
          { name: "Vents & Flues" },
        ],
      },
      {
        name: "Locks & Keys",
        children: [
          { name: "Key Blanks" },
          { name: "Key Caps" },
          { name: "Key Card Entry Systems" },
          { name: "Locks & Latches" },
        ],
      },
      {
        name: "Plumbing",
        children: [
          { name: "Plumbing Fittings & Supports" },
          { name: "Plumbing Fixture Hardware & Parts" },
          { name: "Plumbing Fixtures" },
          { name: "Plumbing Hoses & Supply Lines" },
          { name: "Plumbing Pipes" },
          { name: "Plumbing Repair Kits" },
          { name: "Water Dispensing & Filtration" },
          { name: "Water Levelers" },
          { name: "Water Timers" },
          { name: "Well Supplies" },
        ],
      },
      {
        name: "Power & Electrical Supplies",
        children: [
          { name: "Armatures, Rotors & Stators" },
          { name: "Ballasts & Starters" },
          { name: "Carbon Brushes" },
          { name: "Circuit Breaker Panels" },
          { name: "Conduit & Housings" },
          { name: "Electrical Motors" },
          { name: "Electrical Mount Boxes & Brackets" },
          { name: "Electrical Plug Caps" },
          { name: "Electrical Switches" },
          { name: "Electrical Wires & Cable" },
          { name: "Extension Cord Accessories" },
          { name: "Extension Cords" },
          { name: "Generator Accessories" },
          { name: "Generators" },
          { name: "Home Automation Kits" },
          { name: "Phone & Data Jacks" },
          { name: "Power Converters" },
          { name: "Power Inlets" },
          { name: "Power Inverters" },
          { name: "Power Outlets & Sockets" },
          { name: "Solar Energy Kits" },
          { name: "Solar Panels" },
          { name: "Voltage Transformers & Regulators" },
          { name: "Wall Plates & Covers" },
          { name: "Wall Socket Controls & Sensors" },
          { name: "Wire Caps & Nuts" },
          { name: "Wire Terminals & Connectors" },
        ],
      },
      { name: "Small Engines" },
      { name: "Storage Tanks" },
      { name: "Tool Accessories" },
      { name: "Tools" },
    ],
  },
  {
    name: "Health & Beauty",
    children: [
      {
        name: "Health Care",
        children: [
          { name: "Acupuncture" },
          { name: "Bed Pans" },
          { name: "Biometric Monitor Accessories" },
          { name: "Biometric Monitors" },
          { name: "Condoms" },
          { name: "Conductivity Gels & Lotions" },
          { name: "Contraceptive Cases" },
          { name: "First Aid" },
          { name: "Fitness & Nutrition" },
          { name: "Hearing Aids" },
          { name: "Incontinence Aids" },
          { name: "Light Therapy Lamps" },
          { name: "Medical Alarm Systems" },
          { name: "Medical Identification Tags & Jewelry" },
          { name: "Medical Tests" },
          { name: "Medicine & Drugs" },
          { name: "Mobility & Accessibility" },
          { name: "Occupational & Physical Therapy Equipment" },
          { name: "Pillboxes" },
          { name: "Respiratory Care" },
          { name: "Specimen Cups" },
          { name: "Spermicides" },
          { name: "Stump Shrinkers" },
          { name: "Supports & Braces" },
          { name: "Surgical Lubricants" },
        ],
      },
      {
        name: "Jewelry Cleaning & Care",
        children: [
          { name: "Jewelry Cleaning Solutions & Polishes" },
          { name: "Jewelry Cleaning Tools" },
          { name: "Jewelry Holders" },
          { name: "Jewelry Steam Cleaners" },
          { name: "Watch Repair Kits" },
        ],
      },
      {
        name: "Personal Care",
        children: [
          { name: "Back Care" },
          { name: "Cosmetics" },
          { name: "Cotton Balls" },
          { name: "Cotton Swabs" },
          { name: "Deodorant & Anti-Perspirant" },
          { name: "Ear Care" },
          { name: "Enema Kits & Supplies" },
          { name: "Feminine Sanitary Supplies" },
          { name: "Foot Care" },
          { name: "Hair Care" },
          { name: "Massage & Relaxation" },
          { name: "Oral Care" },
          { name: "Personal Lubricants" },
          { name: "Shaving & Grooming" },
          { name: "Sleeping Aids" },
          { name: "Spray Tanning Tents" },
          { name: "Tanning Beds" },
          { name: "Tweezers" },
          { name: "Vision Care" },
        ],
      },
    ],
  },
  {
    name: "Home & Garden",
    children: [
      { name: "Bathroom Accessories" },
      { name: "Business & Home Security" },
      { name: "Decor" },
      { name: "Emergency Preparedness" },
      { name: "Fireplace & Wood Stove Accessories" },
      { name: "Fireplaces" },
      { name: "Flood, Fire & Gas Safety" },
      { name: "Household Appliance Accessories" },
      { name: "Household Appliances" },
      { name: "Household Supplies" },
      { name: "Kitchen & Dining" },
      { name: "Lawn & Garden" },
      { name: "Lighting" },
      { name: "Lighting Accessories" },
      { name: "Linens & Bedding" },
      { name: "Parasols & Rain Umbrellas" },
      { name: "Plants" },
      { name: "Pool & Spa" },
      { name: "Smoking Accessories" },
      { name: "Umbrella Sleeves & Cases" },
      { name: "Wood Stoves" },
    ],
  },
  {
    name: "Luggage & Bags",
    children: [
      { name: "Backpacks" },
      { name: "Briefcases" },
      { name: "Cosmetic & Toiletry Bags" },
      { name: "Diaper Bags" },
      { name: "Dry Boxes" },
      { name: "Duffel Bags" },
      { name: "Fanny Packs" },
      { name: "Garment Bags" },
      { name: "Luggage Accessories" },
      { name: "Messenger Bags" },
      { name: "Shopping Totes" },
      { name: "Suitcases" },
      { name: "Train Cases" },
    ],
  },
  {
    name: "Mature",
    children: [
      {
        name: "Erotic",
        children: [
          { name: "Erotic Books" },
          { name: "Erotic Clothing" },
          { name: "Erotic DVDs & Videos" },
          { name: "Erotic Food & Edibles" },
          { name: "Erotic Games" },
          { name: "Erotic Magazines" },
          { name: "Pole Dancing Kits" },
          { name: "Sex Toys" },
        ],
      },
      {
        name: "Weapons",
        children: [
          { name: "Brass Knuckles" },
          { name: "Clubs & Batons" },
          { name: "Combat Knives" },
          { name: "Gun Care & Accessories" },
          { name: "Guns" },
          { name: "Mace & Pepper Spray" },
          { name: "Nunchucks" },
          { name: "Spears" },
          { name: "Staff & Stick Weapons" },
          { name: "Stun Guns & Tasers" },
          { name: "Swords" },
          { name: "Throwing Stars" },
          { name: "Whips" },
        ],
      },
    ],
  },
  {
    name: "Media",
    children: [
      {
        name: "Books",
        children: [{ name: "Audiobooks" }, { name: "E-books" }, { name: "Print Books" }],
      },
      { name: "Carpentry & Woodworking Project Plans" },
      {
        name: "DVDs & Videos",
        children: [
          { name: "Film & Television DVDs" },
          { name: "Film & Television Digital Downloads" },
          { name: "Film & Television VHS Tapes" },
        ],
      },
      {
        name: "Magazines & Newspapers",
        children: [{ name: "Magazines" }, { name: "Newspapers" }],
      },
      {
        name: "Music & Sound Recordings",
        children: [
          { name: "Digital Music Downloads" },
          { name: "Music CDs" },
          { name: "Music Cassette Tapes" },
          { name: "Records & LPs" },
          { name: "Spoken Word & Field Recordings" },
        ],
      },
      {
        name: "Product Manuals",
        children: [
          { name: "Camera & Optics Manuals" },
          { name: "Electronics Manuals" },
          { name: "Exercise & Fitness Equipment Manuals" },
          { name: "Household Appliance Manuals" },
          { name: "Kitchen Appliance Manuals" },
          { name: "Model & Toys Manuals" },
          { name: "Office Supply Manuals" },
          { name: "Power Tool & Equipment Manuals" },
          { name: "Vehicle Service Manuals" },
        ],
      },
      { name: "Sheet Music" },
    ],
  },
  {
    name: "Office Supplies",
    children: [
      { name: "Book Accessories" },
      { name: "Desk Pads & Blotters" },
      { name: "Filing & Organization" },
      { name: "General Office Supplies" },
      { name: "Impulse Sealers" },
      { name: "Lap Desks" },
      { name: "Name Plates" },
      { name: "Office & Chair Mats" },
      { name: "Office Carts" },
      { name: "Office Equipment" },
      { name: "Office Instruments" },
      { name: "Paper Handling" },
      { name: "Presentation Supplies" },
      { name: "Shipping Supplies" },
    ],
  },
  {
    name: "Religious & Ceremonial",
    children: [
      { name: "Memorial Ceremony Supplies" },
      { name: "Religious Items" },
      { name: "Wedding Ceremony Supplies" },
    ],
  },
  {
    name: "Software",
    children: [
      { name: "Computer Software" },
      { name: "Digital Goods & Currency" },
      { name: "Video Game Software" },
    ],
  },
  {
    name: "Sporting Goods",
    children: [
      { name: "Athletics" },
      { name: "Exercise & Fitness" },
      { name: "Indoor Games" },
      { name: "Outdoor Recreation" },
    ],
  },
  {
    name: "Toys & Games",
    children: [
      { name: "Game Timers" },
      { name: "Games" },
      { name: "Outdoor Play Equipment" },
      { name: "Puzzles" },
      { name: "Toys" },
    ],
  },
  {
    name: "Vehicles & Parts",
    children: [
      { name: "Vehicle Parts & Accessories" },
      { name: "Vehicles" },
    ],
  },
];

export function getChildrenAtPath(pathParts: string[]): MetaCategoryNode[] {
  let currentList: MetaCategoryNode[] = META_CATEGORY_TREE;
  for (const part of pathParts) {
    if (!part) break;
    const found = currentList.find((item) => item.name === part);
    if (!found || !found.children || found.children.length === 0) {
      return [];
    }
    currentList = found.children;
  }
  return currentList;
}

export function parseCategoryPath(categoryValue?: string): string[] {
  if (!categoryValue) return [];
  return categoryValue
    .split(">")
    .map((s) => s.trim())
    .filter(Boolean);
}
```[cite: 11]

---

### 2. `app/dashboard/catalogs/page.tsx` mein Cascading Category Selector

Is file mein `META_CATEGORY_TREE`, `getChildrenAtPath`, aur `parseCategoryPath` import karein aur **Facebook product category · Optional** column mein cascading dropdowns lagayein—jaise hi aap parent category chunenge, uske andar ke sub-categories ka dropdown turant khul jayega aur final path `Category > SubCategory > Leaf` format mein save hoga[cite: 11].

```tsx
import {
  META_CATEGORY_TREE,
  getChildrenAtPath,
  parseCategoryPath,
} from "@/lib/metaCategoryTree";
```[cite: 11]

Aur table header + `Facebook product category · Optional` `<td>` cell ko is tarah replace karein:

```tsx
<th className="p-2.5 border-r w-64">
  Facebook product category · Optional •
</th>
```[cite: 9]

```tsx
{/* Facebook product category · Optional (Cascading Tree) */}
<td className="p-2.5 border-r">
  {(() => {
    const selectedParts = parseCategoryPath(row.category);
    const levels: Array<{
      levelIndex: number;
      options: { name: string }[];
      selectedValue: string;
    }> = [];

    levels.push({
      levelIndex: 0,
      options: META_CATEGORY_TREE,
      selectedValue: selectedParts[0] || "",
    });

    for (let i = 0; i < selectedParts.length; i++) {
      const prefix = selectedParts.slice(0, i + 1);
      const children = getChildrenAtPath(prefix);
      if (children.length > 0) {
        levels.push({
          levelIndex: i + 1,
          options: children,
          selectedValue: selectedParts[i + 1] || "",
        });
      } else {
        break;
      }
    }

    const handleLevelSelect = (lvlIdx: number, chosenName: string) => {
      const nextParts = selectedParts.slice(0, lvlIdx);
      if (chosenName) {
        nextParts[lvlIdx] = chosenName;
      }
      handleDraftChange(
        row.tempId,
        "category",
        nextParts.join(" > ")
      );
    };

    return (
      <div className="space-y-1.5">
        {levels.map((lvl) => (
          <select
            key={lvl.levelIndex}
            value={lvl.selectedValue}
            onChange={(e) =>
              handleLevelSelect(lvl.levelIndex, e.target.value)
            }
            className="w-full border rounded px-2 py-1 bg-white text-[11px]"
          >
            <option value="">
              {lvl.levelIndex === 0
                ? "Select Category"
                : `Select Sub-category (L${lvl.levelIndex + 1})`}
            </option>
            {lvl.options.map((opt) => (
              <option key={opt.name} value={opt.name}>
                {opt.name}
              </option>
            ))}
          </select>
        ))}
        {row.category && (
          <div className="text-[10px] text-slate-500 font-mono truncate">
            {row.category}
          </div>
        )}
      </div>
    );
  })()}
</td>