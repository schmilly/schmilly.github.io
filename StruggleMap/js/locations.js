// Stored here are defined locations and co-ordinates for use in data.js
// Actual 

const VICLoc = {
    "IEU HQ": {city: "Melbourne", state: "VIC", lat:-37.82909, lng: 144.9583, name:"IEU Victoria HQ"},
}

const CANLoc = {
    "Alexander Maconochie Centre": {city: "Canberra", state: "ACT", lat: -35.37000836961026, lng: 149.17070135129882, name: "Alexander Maconochie Centre"},
    "Bimberi Youth Justice Centre": {city: "Canberra", state: "ACT", lat: -35.222441967085516, lng: 149.1558066409663, name: "Bimberi Youth Justice Centre"},
}

const WALoc = {
    "Wheatstone LNG Facility": {city: "Onslow", state: "WA", lat: -21.6978845, lng: 115.001141, name: "Wheatstone LNG Facility, Ashburton North, Onslow WA 6710"},
    "Barrow Island BWI": {city: "Barrow Island", state: "WA", lat: -20.79785, lng: 115.4063, name: "Barrow Island (BWI) Facilities, WA 6712"},
    "Downer WA Office": {city: "High Wycombe", state: "WA", lat: -31.9453, lng: 116.0011, name: "Downer WA Office, 959 Abernethy Rd, High Wycombe WA 6057"},
}

const DISPUTES28OCTLoc = {
    
}

const CITY_COORDS = {
    "Sydney": [-33.8688, 151.2093],
    "Melbourne": [-37.8136, 144.9631],
    "Brisbane": [-27.4698, 153.0251],
    "Perth": [-31.9505, 115.8605],
    "Adelaide": [-34.9285, 138.6007],
    "Hobart": [-42.8821, 147.3272],
    "Canberra": [-35.2809, 149.1300],
    "Darwin": [-12.4634, 130.8456],
    "Newcastle": [-32.9283, 151.7817],
    "Wollongong": [-34.4278, 150.8931],
    "Geelong": [-38.1499, 144.3617],
    "Gold Coast": [-28.0167, 153.4000],
    "Townsville": [-19.2589, 146.8169],
    "Cairns": [-16.9186, 145.7781],
    "Alice Springs": [-23.6980, 133.8807],
    "Launceston": [-41.4332, 147.1441],
    "Bendigo": [-36.7580, 144.2803],
    "Ballarat": [-37.5622, 143.8503],
    "Mackay": [-21.1412, 149.1864],
    "Rockhampton": [-23.3770, 150.5100],
    "Toowoomba": [-27.5600, 151.9500],
    "Bunbury": [-33.3271, 115.6369],
    "Geraldton": [-28.7744, 114.6086],
    "Port Kembla": [-34.4740, 150.8930],
    "Whyalla": [-33.0330, 137.5800],
    "Port Augusta": [-32.4950, 137.7700],
    "Burnie": [-41.0520, 145.9060],
    "Devonport": [-41.1800, 146.3500],
    "Mildura": [-34.1850, 142.1620],
    "Albury": [-36.0800, 146.9160],
    "Port Hedland": [-20.3107, 118.5876],
    "Pakenham": [-38.0812, 145.4870],
    "Kooragang Island": [-32.886807957868044, 151.77933788271903],
    "Royal Melbourne Hospital": [-37.7990, 144.9560],
    "Royal Women's Hospital": [-37.7980, 144.9560],
    "Royal Children's Hospital": [-37.7920, 144.9500],
    "Monash Medical Centre": [-37.9080, 145.1300],
    "Eastern Health Box Hill": [-37.8180, 145.1250],
    "Ballarat Base Hospital": [-37.5622, 143.8503],
    "Bendigo Hospital": [-36.7580, 144.2803],
    "Hamer Hall": [-37.8180, 144.9670],
    "Melbourne Town Hall": [-37.8150, 144.9660],
    "Keilor": [-37.7167, 144.8333],
    "Hawthorn": [-37.8220, 145.0350],
    "Port Melbourne": [-37.8300, 144.9300],
    "Broadmeadows": [-37.6850, 144.9250],
    "Coburg": [-37.7430, 144.9660],
    "Dandenong": [-37.9830, 145.2150],
    "Niddrie": [-37.7400, 144.8900],
    "Tuggeranong": [-35.4150, 149.0700],
    "Collie": [-33.3600, 116.1500],
    "South Melbourne": [-37.8330, 144.9670],
    "Broome": [-17.961952828044733, 122.23511148707894],
    // Moved here from data.js, 1 Dec 2026
    "Lismore": [-28.8130, 153.2770],
};

const COMPANY = {
        JOHN_HOLLAND: {
        "LineWide Project": {
            city: "Sydney",
            state: "NSW",
            lat: -33.8688,
            lng: 151.2093,
            name: "LineWide Project, Sydney Metro West"
        },
        "Seven Hills Site Office": {
            city: "Seven Hills",
            state: "NSW",
            lat: -33.7760,
            lng: 150.9350,
            name: "John Holland Site Office, Seven Hills"
        }
        },
        DOWNER: {
        HEAD_OFFICE: {
            city: "Sydney",
            state: "NSW",
            lat: -33.7940,
            lng: 151.1280,
            name: "Downer EDI Head Office, Triniti Business Campus, 39 Delhi Rd, North Ryde NSW 2113"
        },
        NSW: {"Rosehill": { city: "Sydney", state: "NSW", lat: -33.8200, lng: 151.0200, name: "Downer EDI Works, 9 Devon St, Rosehill NSW"},
            "Mogo": { city: "Mogo", state: "NSW",lat: -35.7800,lng: 150.1400, name: "Downer EDI Works, 84 Bimbiomie Rd, Mogo NSW"}},
        NT: {
            "Darwin": {
                city: "Darwin",
                state: "NT",
                lat: -12.4500,
                lng: 130.9300,
                name: "Downer, 37 Syrimi Rd, Berrimah NT 0828"
            },
        },
        QLD: {
            "Brisbane Milton": {
                city: "Brisbane",
                state: "QLD",
                lat: -27.4700,
                lng: 153.0000,
                name: "Downer, 135 Coronation Dr, Milton QLD 4064"
            },
            "Brisbane Airport": {
                city: "Brisbane",
                state: "QLD",
                lat: -27.3900,
                lng: 153.1200,
                name: "Downer, 60-62 Qantas Dr, Brisbane Airport QLD 4008"
            },
            "Brendale": {
                city: "Brisbane",
                state: "QLD",
                lat: -27.3200,
                lng: 152.9900,
                name: "Downer EDI Works, 15-27 Armstrong St / 190 Leitchs Rd, Brendale QLD"
            }
        },
        SA: {
            "Largs Bay": {
                city: "Adelaide",
                state: "SA",
                lat: -34.8300,
                lng: 138.4900,
                name: "Downer EDI Works, 88-94 Jetty Rd, Largs Bay SA"
            }
        },
        VIC: {
            "Melbourne Collins St (567)": {
                city: "Melbourne",
                state: "VIC",
                lat: -37.8180,
                lng: 144.9550,
                name: "Downer, Level 10, 567 Collins St, Melbourne VIC 3000"
            },
            "Melbourne Collins St (699)": {
                city: "Melbourne",
                state: "VIC",
                lat: -37.8180,
                lng: 144.9550,
                name: "Downer, Level 10, 699 Collins St, Melbourne VIC 3000"
            },
        },
        WA: {
            "High Wycombe": {
                city: "Perth",
                state: "WA",
                lat: -31.9500,
                lng: 116.0000,
                name: "Downer / Skilltech, 959 Abernethy Rd, High Wycombe WA 6057"
            },
        }
    },
    QANTAS: {
        QLD: [-27.409384485807134, 153.0999336812067],"SYD":[-33.92548617476988,151.18660150979397],"MELB":[-37.66684762449579,144.85497791041078]},
    Mazda: {
        "Warehouse Epping": [-37.64455476631474, 144.98892953573073]
    },
    "Virgin": [-27.481623233095256, 153.02354876968928],
    "Jetstar": [-37.8089, 144.9860],
    "Lummus Imaging": {
        "Birdge Road": [-37.8167, 144.9936],
    },
    "Viva": [-38.07680767751296, 144.37967195955835], //Oil refinery
    "Pacific National": {
        "NSW": [-33.840659007925886, 151.2059929824021],
        "VIC": [-37.802469240892684, 144.91788990626077],
    },
    "Alcoa": {
        "WA": [-32.03623881672403, 115.83298262212477]
    },
    "Nissan Casting": [-38.02148284314224, 145.2165257516094],
    "Arnott's": [-34.94790670988418, 138.55855418822352],
    "Fleurieu Cranes": [-34.84434769783146, 138.5671177063876],
    "DP World": [-33.967410544907686, 151.22038597785794],
    "NRMA": [-33.8459, 151.0699],
    "Stowe": [-33.8119, 151.03241],
    "Bega Dairy": [-36.6661, 149.8231],
    "SCT Logistics":[-31.96318, 115.9876],
    "Bridgestone": {
        "HQ": [-34.9406, 138.6170],
        "Kewdale": [-31.979755860247437, 115.95795684999182], 
    },
    "Ceva Logistics": [-37.8064, 144.7371],
    "Valmet": {
        "NSW": [-33.7650, 151.2755]
    },
    "CSL": {
        "VIC": [-37.6881, 144.9396]
    },
    "RACQ": [-27.5863, 153.1001],
    "Ichthys gas field": [-12.3519, 130.1464],
    "FedEx": { //Fed Ex HQ's in each capital city
        "PER": [-31.991228965142373, 115.91983629673909],
        "SYD": [-33.924754990813874, 151.18778396151285],
        "MELB": [-37.69748673856566, 144.8581720352885],
        "BRIS": [-27.425800876345058, 153.08531336776494],
        "ADL": [-34.945925929930176, 138.5481889223183],
        "CAN": [-35.394494369262326, 149.1650417412423]
    },
    "DXC": {
        "HQ": [-33.779443835275245, 151.12839627976174],
        "VIC": [-37.81644172891636, 144.96220319140227],
        "QLD": [-27.453496838068023, 153.03833752649774],
        "ACT": [-35.313489520105335, 149.18984661134039]
    },
    "K AND S": [-31.957271582472234, 115.98783445823149],
    "ALSTOM": [-31.89636199051062, 116.02331929038176],
    "DYNELEC": [-34.466729848922604, 150.83263302741156],
    "Tomago":[-32.82575691442906, 151.71854990432388],
    "Stowe":[-32.892972222566016, 151.60143883928703],
    "Getinge":[-27.450614416499665, 153.0709445039551],
    "Urban Utilities": [-27.45874371135019, 153.0334156010758],
    "Kinetic": {
        "TAS":[-42.836873711309906, 147.29014111981968]
    },
    "ABC":{
        "NSW":[-33.88235564824446, 151.20164428461771]
    },
    "St John":{
        "WA": [-31.945074720566403, 115.92115051154337]
    },
    "Bureau Veritas": {
    "WA": [-32.0745, 115.9275] // Canning Vale minerals lab
},
"Asahi Beverages": [-37.8225, 144.9645], // Southbank VIC HQ
"Kewco Products": [-34.9997, 138.5200],  // Hove SA
}

const ADL = {
    "Office of Penny Wong": [-34.93047, 138.59855],          // Added 29 Dec 2026: Level 4, 19 Gouger St
    "Port": [-34.9672, 138.5333],
    "Parliament":[-34.92126285587476, 138.5989213569433],
}


const MELB = {
    "Flinders Street Station": [-37.81802, 144.96707],      // Added 29 Dec 2026: main entrance, Flinders & Swanston
    "Port": [-37.84192, 144.9234],
    "Quantem": [-37.8174, 144.9077],
    "Arts Centre": [-37.821456413674404, 144.96882381429486],
    "Trades Hall": [-37.80654107023885, 144.96625939962078],
    "Town Hall": [-37.816106117492154, 144.9670850824903],
    "Uni": [-37.79840685767232, 144.96095388740878],
    "Peter MacCallum Cancer Centre": [-37.80026478320679, 144.95671662077825],
    "RLA Polymers": [-37.817593111961365, 145.305556385398],
    "Overnewton College": [-37.706363106002726, 144.8216275455058],
    "Secure Journeys Melbourne": [-37.68409443780323, 144.94450175001506],
    // Moved here from data.js, 1 Dec 2026
    "DP World West Melbourne": [-37.8110, 144.9160],
    // Added 16 Dec 2026 (Disputes Report, 16 December)
    "Lifeblood West Melbourne": [-37.81102, 144.94892],             // Australian Red Cross Lifeblood, 100-154 Batman St
    "Brimbank Park": [-37.7500, 144.8500],
    "Nestle Campbellfield": [-37.680, 144.950],
    "Crown Equipment Mulgrave": [-37.920, 145.170],
    // Moved here from data.js, 1 Dec 2026
    "Book Grocer Northcote": [-37.7737, 145.0003],          // 263 High St, Northcote
    "Book Grocer Bourke Street": [-37.8137, 144.9650],
    "Book Grocer Spencer Street": [-37.8160, 144.9530],
    "Book Grocer Tullamarine Warehouse": [-37.7084218, 144.8598233], // Unit 5/101-105 Keilor Park Dr, Tullamarine
}

const BRIS = {
    "Reddacliff Place": [-27.47116, 153.02294],             // Added 29 Dec 2026
    "Mater Hospital Brisbane": [-27.486102725716407, 153.02784104315765],
    "Secure Journeys Brisbane": [-27.422621424649737, 153.1022575959132],
    "River": [-27.48038317578606, 153.03099475353326],
    // Moved here from data.js, 1 Dec 2026
    "Veolia Archerfield": [-27.57394, 152.99763],
}

const PER = {
    "US Consulate": [-31.95684, 115.86442],                 // Added 29 Dec 2026: 16 St Georges Tce
    "Ocean": [-32.06461197040717, 115.68461785309951],
    "Airport": [-31.939091610821503, 115.96655132495701],
    "DBCA": [-31.9963, 115.8833], //Department of Biodiversity, Conservation and Attractions
    "TK Elev": [-31.944961151423268, 115.8653410867777], //TK elevators
    "Yagan Square": [-31.95047140130995, 115.85833823031554],
    "ANMF WA": [-31.949586251782964, 115.86587675582653],
    "HSU WA": [-31.94611621466486, 115.87272625396254],
    "Forrest Place": [-31.95206567826836, 115.85939905898098],
    // Moved here from data.js, 1 Dec 2026
    "Parliament House": [-31.9510, 115.8456],
    // Added 2 Dec 2026
    "Wellington Square": [-31.9546913, 115.8717244],          // East Perth
    // Added 16 Dec 2026
    "Burswood Point": [-31.94583, 115.88656],                // Golden Sedayu redevelopment, Racecourse Blvd (Belmont Park peninsula)
}

const SYD = {
    "Town Hall": [-33.87320, 151.20618],                    // Added 29 Dec 2026: Sydney Town Hall, George St
    PalmBeach: [-33.600210104204514, 151.32373590361448],
    "Quay": [-33.86047772953971, 151.2110670199961],
    "Uni": [-33.88810449082193, 151.1871032773295],
    "Northern Beaches": [-33.670256518987316, 151.31802318697055],
    "QANTAS": [-33.92548617476988, 151.18660150979397],
    "Airport": [-33.94111, 151.1746],
    "Water": [-33.81681165499027, 151.00586267114213],
    "Crown": [-33.86263252647517, 151.20102149587257],
    // Moved here from data.js, 1 Dec 2026
    "ARTC NSW interstate network": [-33.8832, 151.2070],
    "Busways Ryde": [-33.8150, 151.1050],
    "Keolis Downer Brookvale": [-33.7640, 151.2700],
    "Transdev John Holland Bondi Junction": [-33.8915, 151.2475],
    "Microsoft Kemps Creek": [-33.8500, 150.8000],
    // Added 3 Dec 2026
    "Ettalong Wharf": [-33.5170063, 151.3416433],             // Ferry Road Public Wharf, Ettalong Beach
}

const MINE = {
    "Wambo": [-32.58159379060998, 151.01065361676308],
    // Moved here from data.js, 1 Dec 2026
    "Premier Coal Collie": [-33.391728, 116.286509],
    "Mangoola": [-32.2, 150.9],
    "Ravensworth": [-32.4, 151.0],
    // Added 29 Dec 2026 (BHP Coal, Bowen Basin)
    "Goonyella Riverside": [-21.80615, 147.95792],
    "Peak Downs": [-22.20064, 148.16317],
    "Saraji": [-22.41627, 148.27642],
}

const REF = { //refinerys
    "Townsville Copper": [-19.253381711248775, 146.83341807654375]
}

const CAN = {
    "US Embassy": [-35.30638, 149.11671],                   // Added 29 Dec 2026: 21 Moonah Pl, Yarralumla
    "ACT Government Analytical Laboratory": [-35.33153716457696, 149.04976620656367],
    "ATO": [-35.34296155147976, 149.08567122290285]
}

const SA = {
    // Added 29 Dec 2026 (SeaLink Kangaroo Island ferry)
    "SeaLink Penneshaw Terminal": [-35.71710, 137.94211],
    "SeaLink Cape Jervis Terminal": [-35.60633, 138.09429],
    "Service Stream SA": [-34.860410821670975, 138.5680181935495],
    "City of Port Adelaide Enfield": [-34.84380947005328, 138.50440372486509],
    "SA Pathology": [-34.9197, 138.6080], //Main lab
    "KONE": [-34.9142, 138.628]
}

const WA = {
    "Varanus Island": [-20.651803004964947, 115.57788827871269],
    "Worsley Alumina": [-33.2421, 116.0666],
    "Port of Broome": [-18.00372, 122.2107],
    // Moved here from data.js, 1 Dec 2026
    "Learmonth Airport": [-22.2356, 114.0886],
    "Covalent Lithium Kwinana": [-32.2220, 115.7700],   // Added 27 Dec 2026: Covalent Lithium Hydroxide Refinery, 15 Mason Rd, Kwinana Beach (approx.)
    // Added 16 Dec 2026 (Disputes Report, 16 December)
    "Karratha Airport": [-20.71181, 116.77411],
}

const QLD = {
    // Added 29 Dec 2026
    "Phosphate Hill": [-21.88583, 139.96741],                  // Incitec Pivot / Ryowa fertiliser plant, south of Mount Isa
    "City of Moreton Bay": [-27.30999, 152.99053],             // Strathpine (council area, Cleanaway kerbside contract)
    "Bethany Christian Care": {
        "The Plains": [-27.5926, 153.1005],
        "Janoah Gardens": [-27.4681, 153.1709],
    },
    "QUT": [-27.4779, 153.0274], //Queensland Uni of Technology
    "Griffith Uni": [-27.5531, 153.0510],
    "Parliament": [-27.475532182152072, 153.02740592577948],
    "Rail": [-27.4663, 153.0253],
    // Added 2 Dec 2026 (Disputes Report, 2 December)
    "Gold Coast City Council": [-28.00961, 153.41223],        // Evandale, Bundall Rd, Bundall
    "BOC Rocklea": [-27.5598, 153.00346],                     // 1688 Ipswich Rd, Rocklea
    "K&S ChemTrans Coopers Plains": [-27.5700, 153.0300],    // Added 16 Dec 2026: approx., same point as the TWU sites list
    // Added 16 Dec 2026 (Disputes Report, 16 December)
    "Woodford Youth Detention Centre": [-26.94806, 152.75024],  // site beside Woodford Correctional Centre, Neurum Rd
    "QTMP Torbanlea": [-25.34493, 152.59543],                   // Queensland Train Manufacturing Program, Torbanlea
}

const TAS = {
    "Franklin Square": [-42.88338, 147.33030],              // Added 29 Dec 2026
    "Royal Hobart Hospital": [-42.8798, 147.3292],
    // Moved here from data.js, 1 Dec 2026
    "Corumbene aged care": [-42.7820, 147.0600],
    "Risdon Prison Complex": [-42.8090, 147.3600],
    // Added 2 Dec 2026 (Disputes Report, 2 December)
    "Country Club Tasmania": [-41.48546, 147.1081],           // Prospect Vale, Launceston
}

const VIC = {
    // Added 29 Dec 2026
    "Toyota Australia HQ": [-37.82687, 144.93437],             // 155 Bertie St, Port Melbourne
    "Port of Portland": [-38.3531, 141.6176],
    "DOT": [-37.8150, 144.9743], //Vic Department of transport,
    "Parks Vic": [-37.81046, 144.96036],
    "Hume City": [-37.681992618429874, 144.91828546273769],
    "Melton Civic Centre": [-37.68207628629816, 144.58708142307282],
    "Thornbury": [-37.75519146696384, 144.9986849416703],
    // Added 8 Dec 2026
    "Fitzroy": [-37.7987, 144.9784],
    // Added 10 Dec 2026
    "Fitzroy Housing Office": [-37.8049, 144.9786],
    // Moved here from data.js, 1 Dec 2026
    "Nestle Broadford": [-37.200, 145.050],
    "Crown Equipment Wodonga": [-36.120, 146.890],
    // Added 2 Dec 2026 (Disputes Report, 2 December)
    "Nufarm Laverton North": [-37.82503, 144.80002],          // 103-109 Pipe Rd, Laverton North
    "Bega Morwell": [-38.23632, 146.39776],                   // Morwell (site address not given, town centre)
    "Orygen Parkville": [-37.78085, 144.94768],               // 35-37 Poplar Rd, Parkville
}

const NSW = {
    // Added 29 Dec 2026
    "Bisalloy Steels Unanderra": [-34.45689, 150.85352],       // Resolution Dr, Unanderra (approx.)
    // Added 10 Dec 2026
    "Office of Prue Car MP": [-33.7620, 150.7742],
    "Office of Janelle Saffin MP": [-28.8090, 153.2770],
    // Moved here from data.js, 1 Dec 2026
    "Office of Clayton Barr MP": [-32.8340, 151.3560],
    "Office of Liza Butler MP": [-34.8800, 150.6000],
    "Office of Steve Whan MP": [-35.3530, 149.2320],
    // Added 2 Dec 2026 (Disputes Report, 2 December) – Healthe Care private hospitals
    "Mayo Private Hospital": [-31.88303, 152.43077],          // Taree
    "Forster Private Hospital": [-32.18842, 152.51387],
    "Gosford Private Hospital": [-33.41845, 151.34969],       // North Gosford
    "Brisbane Waters Private Hospital": [-33.49533, 151.32167], // Woy Woy
    "Tuggerah Lakes Private Hospital": [-33.26234, 151.48251],  // Kanwal
    "Waratah Private Hospital": [-33.96439, 151.10046],       // Hurstville
    "Hurstville Private Hospital": [-33.96222, 151.09588],
    "Maitland Private Hospital": [-32.76593, 151.59811],      // East Maitland / Ashtonfield
}

const PORT = {
    Darwin: [-12.485573622526159, 130.89686447240294], //Ports
    "Hobart": [-42.88178, 147.33922],
    "Portland": [-38.3531, 141.6176],
    "Freo": [-32.044329599057804, 115.74290083340043], //Fremantle
    "Brisbane": [-27.375799326716095, 153.1789399621756],
}

const UNI = {
    Curtin: [-32.005728646410304, 115.89366624971079],
    UWA: [-31.97894700638039, 115.8177931498079],
    SYD: [-33.88850160140012, 151.1874526756167], 
    "QLD": [-27.4977, 153.0128],
    "Griffith": [-27.5531, 153.0510],
    "QLD Uni Tech": [-27.4779, 153.0274],
    "MELB": [-37.79840685767232, 144.96095388740878],
    "TAS": [-42.880384430852374, 147.32736605510502],
    "ANU": [-35.2809, 149.1175],
    // Moved here from data.js, 1 Dec 2026
    "Federation Mt Helen": [-37.6290, 143.8890],
    "Federation Gippsland": [-38.3110, 146.4220],
    "Deakin Burwood": [-37.8470, 145.1150],
    "Deakin Waurn Ponds": [-38.1971, 144.2992],
}

const POWER = { //Power plants
    "Kareeya": [-17.7672, 145.578],
    "Barron Gorge":[-16.8513, 145.6468],
    "Loy Yang":[-38.2509684682121, 146.5776162036045],
    "Gladstone": [-23.84852306388098, 151.21830310883442],
    "Kogan Creek": [-26.9167, 150.7333], 
}

const HOSP = {
    // ============================================
    // NEW SOUTH WALES
    // ============================================
    NSW: {
        // Sydney metropolitan
        "Royal Prince Alfred": [-33.8894, 151.1824],
        "Westmead": [-33.8033, 150.9877],
        "Royal North Shore": [-33.8220, 151.1870],
        "St Vincent's Sydney": [-33.8790, 151.2150],
        "Prince of Wales": [-33.9170, 151.2290],
        "Sydney Children's": [-33.9180, 151.2340],
        "Royal Hospital for Women": [-33.9185, 151.2350],
        "Concord Repatriation General": [-33.8680, 151.1020],
        "Liverpool": [-33.9200, 150.9250],
        "Nepean": [-33.7580, 150.6980],
        "Blacktown": [-33.7720, 150.9080],
        "Campbelltown": [-34.0680, 150.8080],
        "Sutherland": [-34.0350, 151.0780],
        "Manly": [-33.7980, 151.2900],
        "Hornsby Ku-ring-gai": [-33.7030, 151.0960],
        "Ryde": [-33.7960, 151.1070],
        "Fairfield": [-33.8700, 150.9500],
        "Bankstown-Lidcombe": [-33.9250, 151.0330],
        "Auburn": [-33.8480, 151.0330],
        "Mt Druitt": [-33.7700, 150.8200],
        // Newcastle / Hunter
        "John Hunter": [-32.9210, 151.6940],
        "Maitland": [-32.7400, 151.5500],
        "Cessnock District": [-32.8330, 151.3550],
        "Lingard":[-32.94071152459056, 151.7557935807379],
        // Illawarra / South
        "Wollongong": [-34.4250, 150.8880],
        "Shellharbour": [-34.5750, 150.8700],
        "Shoalhaven District Memorial": [-34.8800, 150.6000],
        // Regional
        "Orange Base": [-33.2833, 149.1000],
        "Cootamundra": [-34.6400, 148.0300],
        "Young": [-34.3140, 148.2970],
        "Wagga Wagga Base": [-35.1100, 147.3700],
        "Albury Base": [-36.0700, 146.9200],
        "Dubbo Base": [-32.2430, 148.6050],
        "Tamworth Rural Referral": [-31.0930, 150.9300],
        "Coffs Harbour Health Campus": [-30.2980, 153.1130],
        "Lismore Base": [-28.8080, 153.2780],
        "Port Macquarie Base": [-31.4350, 152.9000],
        "Broken Hill Base": [-31.9550, 141.4650],
        "Bathurst Base": [-33.4200, 149.5800],
        "Goulburn Base": [-34.7530, 149.7200]
    },

    // ============================================
    // VICTORIA
    // ============================================
    VIC: {
        // Added 1 Dec 2026
        "Epworth Geelong": [-38.193773, 144.303107],
        "Epworth Richmond": [-37.817213, 144.993064],
        // Melbourne metropolitan
        "Royal Melbourne": [-37.7990, 144.9560],
        "Royal Women's": [-37.7980, 144.9560],
        "Royal Children's": [-37.7920, 144.9500],
        "Peter MacCallum Cancer Centre": [-37.8003, 144.9567],
        "The Alfred": [-37.8460, 144.9810],
        "St Vincent's Hospital Melbourne": [-37.8090, 144.9780],
        "Austin": [-37.7570, 145.0570],
        "Olivia Newton John Cancer Wellness Centre": [-37.7580, 145.0670],
        "Monash Medical Centre": [-37.9080, 145.1300],
        "Eastern Health Box Hill": [-37.8180, 145.1250],
        "Maroondah": [-37.8280, 145.2420],
        "Angliss": [-37.8780, 145.2680],
        "Northern": [-37.6760, 144.9300],
        "Sunshine": [-37.7920, 144.8290],
        "Footscray": [-37.7965, 144.8990],
        "Werribee Mercy": [-37.8980, 144.6650],
        "Frankston": [-38.1440, 145.1220],
        "Dandenong": [-37.9830, 145.2150],
        "Casey": [-38.0910, 145.3020],
        "Sandringham": [-37.9550, 145.0050],
        "Williamstown": [-37.8580, 144.8920],
        "Heidelberg Repatriation": [-37.7580, 145.0470],
        "Royal Victorian Eye and Ear": [-37.8100, 144.9730],
        // Regional Victoria
        "Ballarat Base": [-37.5622, 143.8503],
        "Bendigo": [-36.7580, 144.2803],
        "Geelong University": [-38.1499, 144.3617],
        "Warrnambool Base": [-38.3830, 142.4830],
        "Mildura Base": [-34.1850, 142.1620],
        "Shepparton GV Health": [-36.3833, 145.4000],
        "Wodonga": [-36.1200, 146.8900],
        "Wangaratta Base": [-36.3550, 146.3200],
        "Sale": [-38.1100, 147.0700],
        "Traralgon": [-38.1950, 146.5400],
        "Hamilton Base": [-37.7450, 142.0230],
        "Horsham Base": [-36.7150, 142.2000],
        "Swan Hill District": [-35.3400, 143.5580],
        "Echuca Regional Health": [-36.1280, 144.7500]
    },

    // ============================================
    // QUEENSLAND
    // ============================================
    QLD: {
        // Brisbane metropolitan
        "Royal Brisbane and Women's": [-27.4480, 153.0280],
        "Princess Alexandra": [-27.5000, 153.0330],
        "Mater Hospital Brisbane": [-27.4861, 153.0278],
        "Queensland Children's": [-27.5020, 153.0290],
        "Mater Mothers'": [-27.4870, 153.0280],
        "Greenslopes Private": [-27.5040, 153.0460],
        "Redcliffe": [-27.2340, 153.1080],
        "Prince Charles": [-27.3930, 153.0280],
        "Royal Brisbane": [-27.4480, 153.0280],
        "Redland": [-27.6120, 153.2880],
        "Logan": [-27.6650, 153.1550],
        "Ipswich": [-27.6140, 152.7600],
        "Caboolture": [-27.0850, 152.9520],
        // Gold Coast
        "Gold Coast University": [-27.9610, 153.3800],
        "Robina": [-28.0800, 153.3930],
        // Regional
        "Townsville University": [-19.3250, 146.7550],
        "Cairns": [-16.9130, 145.7690],
        "Sunshine Coast University": [-26.7300, 153.1050],
        "Toowoomba": [-27.56941, 151.94431], // Corrected 16 Dec 2026: Toowoomba Hospital, Pechey St (was city centre)
        "Rockhampton": [-23.3770, 150.5100],
        "Mackay Base": [-21.1412, 149.1864],
        "Bundaberg": [-24.8670, 152.3480],
        "Gladstone": [-23.8420, 151.2550],
        "Hervey Bay": [-25.2900, 152.8300],
        "Maryborough": [-25.5300, 152.7000],
        "Mount Isa Base": [-20.7250, 139.4920],
        "Emerald": [-23.5250, 148.1620],
        "Longreach": [-23.4400, 144.2500],
        "Gympie": [-26.1900, 152.6650],
        "Nambour General": [-26.6250, 152.9550],
        "Kingaroy": [-26.5400, 151.8400],
        "Roma": [-26.5700, 148.7900],
        "Bowen": [-20.0100, 148.2450]
    },

    // ============================================
    // WESTERN AUSTRALIA
    // ============================================
    WA: {
        // Perth metropolitan
        "Royal Perth": [-31.9520, 115.8650],
        "Sir Charles Gairdner": [-31.9505, 115.8000],
        "Fiona Stanley": [-32.0700, 115.8220],
        "King Edward Memorial": [-31.9530, 115.8320],
        "Perth Children's": [-31.9500, 115.8050],
        "Princess Margaret": [-31.9530, 115.8320],
        "Fremantle": [-32.0550, 115.7550],
        "Rockingham General": [-32.2780, 115.7450],
        "Joondalup Health Campus": [-31.7450, 115.7700],
        "Armadale Kelmscott Memorial": [-32.1520, 116.0170],
        "Swan District": [-31.8900, 115.9800],
        "Bentley": [-32.0000, 115.9200],
        "Kalamunda": [-31.9800, 116.0700],
        // Regional WA
        "Bunbury Regional": [-33.3271, 115.6369],
        "Geraldton Regional": [-28.7744, 114.6086],
        "Albany Health Campus": [-35.0230, 117.8830],
        "Kalgoorlie Health Campus": [-30.7480, 121.4690],
        "Port Hedland Health Campus": [-20.3107, 118.5876],
        "Karratha Health Campus": [-20.7360, 116.8460],
        "Broome Health Campus": [-17.9614, 122.2353],
        "Carnarvon Health Campus": [-24.8840, 113.6580],
        "Esperance Health Campus": [-33.8600, 121.8900],
        "Northam Health Service": [-31.6500, 116.6700],
        "Narrogin Health Service": [-32.9330, 117.1780],
        "Collie Health Service": [-33.3600, 116.1500],
        "Merredin Health Service": [-31.4800, 118.2800]
    },

    // ============================================
    // SOUTH AUSTRALIA
    // ============================================
    SA: {
        // Adelaide metropolitan
        "Royal Adelaide": [-34.9210, 138.6020],
        "Flinders Medical Centre": [-35.0167, 138.5667],
        "Lyell McEwin": [-34.7500, 138.6000],
        "The Queen Elizabeth": [-34.9030, 138.5350],
        "Modbury": [-34.8330, 138.6880],
        "Noarlunga Health Services": [-35.1420, 138.5020],
        "Repatriation General": [-35.0130, 138.5760],
        "Women's and Children's": [-34.9230, 138.6020],
        "SA Pathology": [-34.9197, 138.6080],
        "Adelaide Remand Centre": [-34.9170, 138.5900],
        "Hampstead Rehabilitation Centre": [-34.8700, 138.6100],
        "Glenside Health Services": [-34.9470, 138.6150],
        // Regional SA
        "Mount Gambier": [-37.8320, 140.7730],
        "Whyalla": [-33.0330, 137.5800],
        "Port Augusta": [-32.4950, 137.7700],
        "Port Pirie": [-33.1900, 138.0100],
        "Berri": [-34.2830, 140.6000],
        "Murray Bridge": [-35.1230, 139.2730],
        "Mount Barker": [-35.0700, 138.8600],
        "Victor Harbor": [-35.5530, 138.6200],
        "Gawler": [-34.6000, 138.7500],
        "Tanunda": [-34.5200, 138.9500]
    },

    // ============================================
    // TASMANIA
    // ============================================
    TAS: {
        "Royal Hobart": [-42.8798, 147.3292],
        "Launceston General": [-41.4420, 147.1400],
        "North West Regional": [-41.0520, 145.9060],
        "Mersey Community": [-41.22916, 146.42225], // Corrected 1 Dec 2026: was Devonport; the hospital is in Latrobe
        "Tolosa Street Mental Health Service": [-42.8650, 147.3000],
        "Roy Fagan Centre": [-42.8800, 147.3100],
        "Wellington Clinics": [-42.8798, 147.3292],
        "St John's Park": [-42.8700, 147.3050],
        "Clare House": [-42.8900, 147.3200],
        // Moved here from data.js, 1 Dec 2026
        "Beaconsfield District Health Service": [-41.19391, 146.80606],
    },

    // ============================================
    // AUSTRALIAN CAPITAL TERRITORY
    // ============================================
    ACT: {
        "Canberra": [-35.3456, 149.0990], // Corrected 1 Dec 2026: Canberra Hospital, Garran
        "Calvary Public Hospital Bruce": [-35.2340, 149.0700],
        "University of Canberra": [-35.2380, 149.0880],
        "Centenary Hospital for Women and Children": [-35.3456, 149.0990], // Corrected 1 Dec 2026: on the Canberra Hospital campus
        "ACT Government Analytical Laboratory": [-35.3315, 149.0498],
    },

    // ============================================
    // NORTHERN TERRITORY
    // ============================================
    NT: {
        "Royal Darwin": [-12.3549, 130.8828], // Corrected 1 Dec 2026: Tiwi
        "Darwin Private": [-12.4230, 130.8580],
        "Alice Springs": [-23.6980, 133.8807],
        "Gove District": [-12.1870, 136.7820],
        "Katherine District": [-14.4680, 132.2640],
        "Palmerston Regional": [-12.4830, 130.9800],
        "Darwin Correctional Centre": [-12.4700, 130.9700],
        "Berrimah Correctional Centre": [-12.4500, 130.9300],
        "Alice Springs Correctional Centre": [-23.7200, 133.8700],
        "Tennant Creek": [-19.64794, 134.18696], // Added 16 Dec 2026: Tennant Creek Hospital, Memorial Dr
    }
};

const LIB = {
    "WA State":[-31.9490, 115.8605],
}//Libraries

const SPCFC_COMP = {
    SOUTH32:
    {"Worsley Alumina": {city:"Worsley",state:"WA", lat: -33.1345, lng: 116.0436, name:"Worsley Alumina"}
    }
}


// Additional specific locations added for data.js
const SPECIFIC = {
    "Metcash Crestmead DC": {
    city: "Crestmead", state: "QLD",
    lat: -27.6865, lng: 153.0711,
    name: "Metcash Crestmead Distribution Centre, Crestmead"
},
    "Gadaleta Steel Fabrication Whyalla": {
    city: "Whyalla Norrie", state: "SA",
    lat: -33.029615, lng: 137.539543,
    name: "Gadaleta Steel Fabrication, 25 Jacobs Street, Whyalla Norrie SA 5608"
},
"Gadaleta Steel Fabrication Port Pirie": {
    city: "Port Pirie", state: "SA",
    lat: -33.185833, lng: 138.016944,
    name: "Gadaleta Steel Fabrication, 12 Wattle Street, Port Pirie SA 5540"
},
"CFMEU Unknown Ballot": {
    city: "Unknown", state: "",
    lat: -25.5, lng: 134.0,
    name: "CFMEU Ballot B2026/1457 (employer not specified)"
},
    WESTDOWN: { name: "Western Down Reigonal Council", state: "QLD", city: "Western Downs", lat: -27.1833, lng: 151.2667 },
    "SA Pathaology": { city: "Adelaide", state: "SA", lat: SA["SA Pathology"][0], lng: SA["SA Pathology"][1], name: "SA Pathology" },
    // VIC
    "Department of Education": { city: "Melbourne", state: "VIC", lat: -37.8150, lng: 144.9743, name: "Department of Education" },
    "Victorian Parliament": { city: "Melbourne", state: "VIC", lat: -37.8110, lng: 144.9730, name: "Parliament House" },
    "Trades Hall": { city: "Melbourne", state: "VIC", lat: -37.8065, lng: 144.9663, name: "Trades Hall" },
    "Melbourne Town Hall": { city: "Melbourne", state: "VIC", lat: -37.8161, lng: 144.9671, name: "Melbourne Town Hall" },
    "Coburg Town Hall": { city: "Coburg", state: "VIC", lat: -37.74129294925127, lng: 144.9692153636598, name: "Coburg Town Hall" },
    "Hadfield Depot": { city: "Hadfield", state: "VIC", lat: -37.71287439536223, lng:  144.94506529489644, name: "Hadfield Depot" },
    "Merri-bek Council": { city: "Coburg", state: "VIC", lat: -37.44, lng: 144.57, name: "Merri-bek Council" },
    "Hume City Council": { city: "Broadmeadows", state: "VIC", lat: -37.6820, lng: 144.9183, name: "Hume City Council" },
    "Greater Dandenong Council": { city: "Dandenong", state: "VIC", lat: -37.9830, lng: 145.2150, name: "Greater Dandenong Council" },
    "Yarra City Council": { city: "Richmond", state: "VIC", lat: -37.8000, lng: 144.9800, name: "Yarra City Council" },
    "Maribyrnong Council": { city: "Footscray", state: "VIC", lat: -37.7800, lng: 144.9000, name: "Maribyrnong Council" },
    "Darebin Council": { city: "Preston", state: "VIC", lat: -37.7500, lng: 145.0000, name: "Darebin Council" },
    "Hobsons Bay Council": { city: "Altona", state: "VIC", lat: -37.8600, lng: 144.8800, name: "Hobsons Bay Council" },
    "Melbourne City Council": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Melbourne City Council" },
    "Bendigo Hospital": { city: "Bendigo", state: "VIC", lat: -36.7580, lng: 144.2803, name: "Bendigo Hospital" },
    "Ballarat Base Hospital": { city: "Ballarat", state: "VIC", lat: -37.5622, lng: 143.8503, name: "Ballarat Base Hospital" },
    "Footscray Hospital": { city: "Footscray", state: "VIC", lat: -37.7965, lng: 144.8990, name: "Footscray Hospital" },
    "Northern Health": { city: "Epping", state: "VIC", lat: -37.6760, lng: 144.9300, name: "Northern Health" },
    "St Vincent's Hospital Melbourne": { city: "Fitzroy", state: "VIC", lat: -37.8090, lng: 144.9780, name: "St Vincent's Hospital Melbourne" },
    "Peter MacCallum Cancer Centre": { city: "Melbourne", state: "VIC", lat: -37.8003, lng: 144.9567, name: "Peter MacCallum Cancer Centre" },
    "Royal Melbourne Hospital": { city: "Parkville", state: "VIC", lat: -37.7990, lng: 144.9560, name: "Royal Melbourne Hospital" },
    "Royal Women's Hospital": { city: "Parkville", state: "VIC", lat: -37.7980, lng: 144.9560, name: "Royal Women's Hospital" },
    "Royal Children's Hospital": { city: "Parkville", state: "VIC", lat: -37.7920, lng: 144.9500, name: "Royal Children's Hospital" },
    "Monash Medical Centre": { city: "Clayton", state: "VIC", lat: -37.9080, lng: 145.1300, name: "Monash Medical Centre" },
    "Eastern Health Box Hill": { city: "Box Hill", state: "VIC", lat: -37.8180, lng: 145.1250, name: "Eastern Health Box Hill" },
    "The Alfred": { city: "Melbourne", state: "VIC", lat: -37.8460, lng: 144.9810, name: "The Alfred" },
    "Austin Hospital": { city: "Heidelberg", state: "VIC", lat: -37.7570, lng: 145.0570, name: "Austin Hospital" },
    "Olivia Newton John Cancer Wellness Centre": { city: "Heidelberg", state: "VIC", lat: -37.7580, lng: 145.0670, name: "Olivia Newton John Cancer Wellness Centre" },
    "Frankston Hospital": { city: "Frankston", state: "VIC", lat: -38.1440, lng: 145.1220, name: "Frankston Hospital" },
    "Dandenong Hospital": { city: "Dandenong", state: "VIC", lat: -37.9830, lng: 145.2150, name: "Dandenong Hospital" },
    "Casey Hospital": { city: "Berwick", state: "VIC", lat: -38.0910, lng: 145.3020, name: "Casey Hospital" },
    "Sandringham Hospital": { city: "Sandringham", state: "VIC", lat: -37.9550, lng: 145.0050, name: "Sandringham Hospital" },
    "Williamstown Hospital": { city: "Williamstown", state: "VIC", lat: -37.8580, lng: 144.8920, name: "Williamstown Hospital" },
    "Heidelberg Repatriation Hospital": { city: "Heidelberg", state: "VIC", lat: -37.7580, lng: 145.0470, name: "Heidelberg Repatriation Hospital" },
    "Royal Victorian Eye and Ear Hospital": { city: "East Melbourne", state: "VIC", lat: -37.8100, lng: 144.9730, name: "Royal Victorian Eye and Ear Hospital" },
    "Geelong University Hospital": { city: "Geelong", state: "VIC", lat: -38.1499, lng: 144.3617, name: "Geelong University Hospital" },
    "Warrnambool Base Hospital": { city: "Warrnambool", state: "VIC", lat: -38.3830, lng: 142.4830, name: "Warrnambool Base Hospital" },
    "Mildura Base Hospital": { city: "Mildura", state: "VIC", lat: -34.1850, lng: 142.1620, name: "Mildura Base Hospital" },
    "Shepparton GV Health": { city: "Shepparton", state: "VIC", lat: -36.3833, lng: 145.4000, name: "Shepparton GV Health" },
    "Wodonga Hospital": { city: "Wodonga", state: "VIC", lat: -36.1200, lng: 146.8900, name: "Wodonga Hospital" },
    "Wangaratta Base Hospital": { city: "Wangaratta", state: "VIC", lat: -36.3550, lng: 146.3200, name: "Wangaratta Base Hospital" },
    "Sale Hospital": { city: "Sale", state: "VIC", lat: -38.1100, lng: 147.0700, name: "Sale Hospital" },
    "Traralgon Hospital": { city: "Traralgon", state: "VIC", lat: -38.1950, lng: 146.5400, name: "Traralgon Hospital" },
    "Hamilton Base Hospital": { city: "Hamilton", state: "VIC", lat: -37.7450, lng: 142.0230, name: "Hamilton Base Hospital" },
    "Horsham Base Hospital": { city: "Horsham", state: "VIC", lat: -36.7150, lng: 142.2000, name: "Horsham Base Hospital" },
    "Swan Hill District Hospital": { city: "Swan Hill", state: "VIC", lat: -35.3400, lng: 143.5580, name: "Swan Hill District Hospital" },
    "Echuca Regional Health": { city: "Echuca", state: "VIC", lat: -36.1280, lng: 144.7500, name: "Echuca Regional Health" },
    "Scope Head Office": { city: "Hawthorn", state: "VIC", lat: -37.8220, lng: 145.0350, name: "Scope Head Office" },
    "RLA Polymers": { city: "Melbourne", state: "VIC", lat: -37.8176, lng: 145.3056, name: "RLA Polymers" },
    "Acciona Office": { city: "South Melbourne", state: "VIC", lat: -37.8330, lng: 144.9670, name: "Acciona Office" },
    "Pakenham Depot": { city: "Pakenham", state: "VIC", lat: -38.0812, lng: 145.4870, name: "Pakenham Depot" },
    "Cleanaway Dandenong": { city: "Dandenong", state: "VIC", lat: -37.9830, lng: 145.2150, name: "Cleanaway Dandenong" },
    "Coliban Water": { city: "Bendigo", state: "VIC", lat: -36.7580, lng: 144.2803, name: "Coliban Water" },
    "Campbell's Soup Shepparton": { city: "Shepparton", state: "VIC", lat: -36.3833, lng: 145.4000, name: "Campbell's Soup Shepparton" },
    "Crown Melbourne": { city: "Melbourne", state: "VIC", lat: -37.8226, lng: 144.9580, name: "Crown Melbourne" },
    "AEMO": { city: "Melbourne", state: "VIC", lat: -37.815444913728015, lng: 144.96835343370844, name: "AEMO" },
    "Note Printing Australia": { city: "Melbourne", state: "VIC", lat: -37.61241502895625, lng: 144.9442323770421, name: "Note Printing Australia" },
    "Mazda Australia Epping": { city: "Epping", state: "VIC", lat: -37.6500, lng: 145.0300, name: "Mazda Australia Epping" },
    "Air Radiators Lara": { city: "Lara", state: "VIC", lat: -38.1499, lng: 144.3617, name: "Air Radiators Lara" },
    "Vindex Sunshine": { city: "Sunshine", state: "VIC", lat: -37.7900, lng: 144.8300, name: "Vindex Sunshine" },
    "Bucher Municipal": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Bucher Municipal" },
    "CSR Yarraville": { city: "Yarraville", state: "VIC", lat: -37.8167, lng: 144.8833, name: "CSR Yarraville" },
    "Healthscope Facilities": { city: "Melbourne", state: "VIC", lat: -37.7965, lng: 144.9570, name: "Healthscope Facilities" },
    "Healthscope Geelong": {city: "Geelong", state: "VIC", lat: -38.18241397617918, lng: 144.39337957616232, name: "Healthscope Geelong" },
    "Aurora Healthcare": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Aurora Healthcare" },
    "Epworth Medical Imaging": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Epworth Medical Imaging" },
    "Infrabuild Wire Mill": { city: "Geelong", state: "VIC", lat: -38.1499, lng: 144.3617, name: "Infrabuild Wire Mill" },
    "Opal Maryvale Mill": { city: "Maryvale", state: "VIC", lat: -38.2000, lng: 146.4000, name: "Opal Maryvale Mill" },
    "Victoria University": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Victoria University" },
    "Maurice Blackburn": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Maurice Blackburn" },
    "Ravenhall Correctional Centre": { city: "Ravenhall", state: "VIC", lat: -37.7600, lng: 144.7500, name: "Ravenhall Correctional Centre" },
    "Fulham Correctional Centre": { city: "Fulham", state: "VIC", lat: -38.1000, lng: 147.0000, name: "Fulham Correctional Centre" },
    "Department of Health": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Department of Health" },
    "Kinetic Depots": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Kinetic Depots" },
    "NPT Depot": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "NPT Depot" },
    "Lumus Imaging": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Lumus Imaging" },
    "DFFH": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "DFFH" },
    "Education Minister's Office": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Education Minister's Office" },
    "Ambulance Victoria": { city: "Melbourne", state: "VIC", lat: -37.8136, lng: 144.9631, name: "Ambulance Victoria" },
    "Treasury Gardens": { city: "Melbourne", state: "VIC", lat: -37.8150, lng: 144.9730, name: "Treasury Gardens" },
    "Parliament House": { city: "Melbourne", state: "VIC", lat: -37.8110, lng: 144.9730, name: "Parliament House" },
    "Arts Centre Melbourne": { city: "Melbourne", state: "VIC", lat: -37.8215, lng: 144.9688, name: "Arts Centre Melbourne" },
    "Hamer Hall": { city: "Melbourne", state: "VIC", lat: -37.8180, lng: 144.9670, name: "Hamer Hall" },
    "Melton Civic Centre": { city: "Melton", state: "VIC", lat: -37.6821, lng: 144.5871, name: "Melton Civic Centre" },
    "Thornbury": { city: "Thornbury", state: "VIC", lat: -37.7552, lng: 144.9987, name: "Thornbury" },
    // NSW
    "Sydney Trains": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Sydney Trains" },
    "NSW Parliament": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "NSW Parliament" },
    "Sydney Airport": { city: "Sydney", state: "NSW", lat: -33.9411, lng: 151.1746, name: "Sydney Airport" },
    "Port Botany": { city: "Sydney", state: "NSW", lat: -33.9674, lng: 151.2204, name: "Port Botany" },
    "Woolworths DC": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Woolworths Distribution Centre" },
    "Wingecarribee Shire Council": { city: "Bowral", state: "NSW", lat: -34.4800, lng: 150.4200, name: "Wingecarribee Shire Council" },
    "Kiama Council": { city: "Kiama", state: "NSW", lat: -34.6700, lng: 150.8550, name: "Kiama Council" },
    "Riverina Water": { city: "Wagga Wagga", state: "NSW", lat: -35.1080, lng: 147.3590, name: "Riverina Water" },
    "Coca-Cola Northmead": { city: "Northmead", state: "NSW", lat: -33.7830, lng: 151.0000, name: "Coca-Cola Northmead" },
    "Downer Engineering": { city: "Newcastle", state: "NSW", lat: -32.9283, lng: 151.7817, name: "Downer Engineering" },
    "Vales Point Power Station": { city: "Lake Macquarie", state: "NSW", lat: -33.1400, lng: 151.5400, name: "Vales Point Power Station" },
    "Progress Rail": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Progress Rail" },
    "Ulan Underground Mine": { city: "Mudgee", state: "NSW", lat: -32.6000, lng: 149.5900, name: "Ulan Underground Mine" },
    "Snowy 2.0": { city: "Cooma", state: "NSW", lat: -36.2350, lng: 148.5900, name: "Snowy 2.0 Project" },
    "Royal Newcastle Centre": { city: "Newcastle", state: "NSW", lat: -32.9283, lng: 151.7817, name: "Royal Newcastle Centre" },
    "Immigration Detention Centres": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Immigration Detention Centres" },
    "Dnata": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Dnata" },
    "Concrite": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "Concrite" },
    "NSW public hospitals": { city: "Sydney", state: "NSW", lat: -33.8688, lng: 151.2093, name: "NSW public hospitals" },
    // QLD
    "Queensland Rail": { city: "Brisbane", state: "QLD", lat: -27.4663, lng: 153.0253, name: "Queensland Rail" },
    "Queensland Parliament": { city: "Brisbane", state: "QLD", lat: -27.4755, lng: 153.0274, name: "Queensland Parliament" },
    "Brisbane City Council": { city: "Brisbane", state: "QLD", lat: -27.4698, lng: 153.0251, name: "Brisbane City Council" },
    "Brisbane Youth Detention Centre": { city: "Brisbane", state: "QLD", lat: -27.4698, lng: 153.0251, name: "Brisbane Youth Detention Centre" },
    "Cairns Youth Detention Centre": { city: "Cairns", state: "QLD", lat: -16.9186, lng: 145.7781, name: "Cairns Youth Detention Centre" },
    "Western Downs Council": { city: "Dalby", state: "QLD", lat: -27.1833, lng: 151.2667, name: "Western Downs Council" },
    "Isis Sugar Mill": { city: "Isis Central", state: "QLD", lat: -25.1954, lng: 152.2088, name: "Isis Central Sugar Mill" }, // Corrected 1 Dec 2026: Kevin Livingstone Dr, Isis Central
    "Noosa City Council": { city: "Noosa", state: "QLD", lat: -26.4000, lng: 153.0900, name: "Noosa City Council" },
    "Queensland Fertility Group": { city: "Brisbane", state: "QLD", lat: -27.4698, lng: 153.0251, name: "Queensland Fertility Group" },
    "UGL Townsville": { city: "Townsville", state: "QLD", lat: -19.2589, lng: 146.8169, name: "UGL Townsville" },
    "Gladstone Port": { city: "Gladstone", state: "QLD", lat: -23.8420, lng: 151.2550, name: "Gladstone Port" },
    "Department of Transport and Main Roads": { city: "Cairns", state: "QLD", lat: -16.9186, lng: 145.7781, name: "Department of Transport and Main Roads" },
    "Queensland public hospitals": { city: "Brisbane", state: "QLD", lat: -27.4698, lng: 153.0251, name: "Queensland public hospitals" },
    "TAFEs across Queensland": { city: "Brisbane", state: "QLD", lat: -27.4698, lng: 153.0251, name: "TAFEs across Queensland" },
    // WA
    "BHP Port Hedland": { city: "Port Hedland", state: "WA", lat: -20.3107, lng: 118.5876, name: "BHP Port Hedland" },
    "Fremantle Port": { city: "Fremantle", state: "WA", lat: -32.0443, lng: 115.7429, name: "Fremantle Port" },
    "Perth Airport": { city: "Perth", state: "WA", lat: -31.9391, lng: 115.9666, name: "Perth Airport" },
    "Curtin University": { city: "Perth", state: "WA", lat: -32.0064, lng: 115.8940, name: "Curtin University" },
    "BP Refinery Kwinana": { city: "Kwinana", state: "WA", lat: -32.2333, lng: 115.7833, name: "BP Refinery Kwinana" },
    "Mining Area C": { city: "Pilbara", state: "WA", lat: -22.0000, lng: 119.0000, name: "Mining Area C" },
    "Pluto 2 LNG": { city: "Karratha", state: "WA", lat: -20.7360, lng: 116.8460, name: "Pluto 2 LNG Project" },
    "Premier Coal Mine": { city: "Collie", state: "WA", lat: -33.3600, lng: 116.1500, name: "Premier Coal Mine" },
    "Barrow Island": { city: "Barrow Island", state: "WA", lat: -20.8000, lng: 115.4000, name: "Barrow Island" },
    "Ventia custodial services": { city: "Perth", state: "WA", lat: -31.9505, lng: 115.8605, name: "Ventia custodial services" },
    "SCT Logistics Perth": { city: "Perth", state: "WA", lat: COMPANY["SCT Logistics"][0], lng: COMPANY["SCT Logistics"][1], name: "SCT Logistics Perth" },
    "Freo Cranes Pilbara": { city: "Pilbara", state: "WA", lat: -22.0000, lng: 119.0000, name: "Freo Cranes Pilbara" },
    // SA
    "SA Health": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "SA Health" },
    "SA Parliament": { city: "Adelaide", state: "SA", lat: -34.9213, lng: 138.5989, name: "SA Parliament" },
    "Osborne Naval Shipyard": { city: "Adelaide", state: "SA", lat: -34.7900, lng: 138.5000, name: "Osborne Naval Shipyard" },
    "Catholic Education Office": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "Catholic Education Office" },
    "PepsiCo": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "PepsiCo" },
    "SA public hospitals": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "SA public hospitals" },
    "SA prisons": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "SA prisons" },
    "Aurizon SA": { city: "Adelaide", state: "SA", lat: -34.9285, lng: 138.6007, name: "Aurizon SA" },
    // TAS
    "TasRail": { city: "Hobart", state: "TAS", lat: -42.8821, lng: 147.3272, name: "TasRail" },
    "Tasmanian Parliament": { city: "Hobart", state: "TAS", lat: -42.8865, lng: 147.3301, name: "Tasmanian Parliament House" }, // Parliament House, Salamanca Place (was Hobart city centre)
    "Launceston Reception Prison": { city: "Launceston", state: "TAS", lat: -41.4332, lng: 147.1441, name: "Launceston Reception Prison" },
    "Hobart Reception Prison": { city: "Hobart", state: "TAS", lat: -42.87960, lng: 147.32885, name: "Hobart Reception Prison" }, // Added 16 Dec 2026: Liverpool St police complex
    "St John Ambulance NT": { city: "Darwin", state: "NT", lat: -12.37553, lng: 130.87698, name: "St John Ambulance NT, Casuarina" }, // Added 16 Dec 2026
    "TasWater": { city: "Hobart", state: "TAS", lat: -42.8821, lng: 147.3272, name: "TasWater" },
    "Ambulance Tasmania": { city: "Hobart", state: "TAS", lat: -42.8821, lng: 147.3272, name: "Ambulance Tasmania" },
    "Department of Premier and Cabinet": { city: "Hobart", state: "TAS", lat: -42.8821, lng: 147.3272, name: "Department of Premier and Cabinet" },
    // ACT
    "ACT Government": { city: "Canberra", state: "ACT", lat: -35.2809, lng: 149.1300, name: "ACT Government" },
    "ACT Parliament": { city: "Canberra", state: "ACT", lat: -35.3075, lng: 149.1244, name: "ACT Legislative Assembly" },
    "Tuggeranong": { city: "Tuggeranong", state: "ACT", lat: -35.4150, lng: 149.0700, name: "Tuggeranong" },
    "ACT public schools": { city: "Canberra", state: "ACT", lat: -35.2809, lng: 149.1300, name: "ACT public schools" },
    // NT
    "Darwin Correctional Centre": { city: "Darwin", state: "NT", lat: -12.4700, lng: 130.9700, name: "Darwin Correctional Centre" },
    "Berrimah Correctional Centre": { city: "Darwin", state: "NT", lat: -12.4500, lng: 130.9300, name: "Berrimah Correctional Centre" },
    "Darwin public hospitals": { city: "Darwin", state: "NT", lat: -12.4634, lng: 130.8456, name: "Darwin public hospitals" },
};

const AIRPORT_ARRAY = [
    { city: "Sydney",    state: "NSW", lat: SYD["Airport"][0], lng: SYD["Airport"][1], name: "Sydney Airport" },
    { city: "Melbourne", state: "VIC", lat: -37.6690, lng: 144.8410, name: "Melbourne Airport" },
    { city: "Brisbane",  state: "QLD", lat: -27.3842, lng: 153.1175, name: "Brisbane Airport" },
    { city: "Perth",     state: "WA",  lat: SPECIFIC["Perth Airport"].lat, lng: SPECIFIC["Perth Airport"].lng, name: "Perth Airport" },
    { city: "Adelaide",  state: "SA",  lat: -34.9450, lng: 138.5306, name: "Adelaide Airport" },
    { city: "Hobart",    state: "TAS", lat: -42.8361, lng: 147.5103, name: "Hobart Airport" },
    { city: "Darwin",    state: "NT",  lat: -12.4147, lng: 130.8767, name: "Darwin Airport" },
    { city: "Canberra",  state: "ACT", lat: -35.3069, lng: 149.1950, name: "Canberra Airport" }
];


const RAFFWUBOOKSTORE_LOCATIONS = [
    // ============================================
    // HARRY HARTOG - NEW SOUTH WALES
    // ============================================
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.891626,
        lng: 151.250738,
        name: "Harry Hartog Bondi Junction"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.7962,
        lng: 151.1832,
        name: "Harry Hartog Chatswood Chase"
    },
    {
        city: "East Maitland",
        state: "NSW",
        lat: -32.7345,
        lng: 151.5800,
        name: "Harry Hartog Green Hills"
    },
    {
        city: "Newcastle",
        state: "NSW",
        lat: -32.9420,
        lng: 151.7050,
        name: "Harry Hartog Kotara"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.7775,
        lng: 151.1195,
        name: "Harry Hartog Macquarie"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -34.035012,
        lng: 151.100249,
        name: "Harry Hartog Miranda"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.8280,
        lng: 151.2440,
        name: "Harry Hartog Mosman"
    },
    {
        city: "Narellan",
        state: "NSW",
        lat: -34.0400,
        lng: 150.7400,
        name: "Harry Hartog Narellan"
    },
    {
        city: "Penrith",
        state: "NSW",
        lat: -33.7510,
        lng: 150.6940,
        name: "Harry Hartog Penrith"
    },
    {
        city: "Shellharbour",
        state: "NSW",
        lat: -34.5600,
        lng: 150.8400,
        name: "Harry Hartog Shellharbour"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.7620,
        lng: 151.2490,
        name: "Harry Hartog Warringah"
    },

    // ============================================
    // BERKELOUW BOOKS - NEW SOUTH WALES
    // ============================================
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.7960,
        lng: 151.2540,
        name: "Berkelouw Balgowlah"
    },
    {
        city: "Berrima",
        state: "NSW",
        lat: -34.46915,
        lng: 150.36089,
        name: "Berkelouw Book Barn Berrima"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.7040,
        lng: 151.0990,
        name: "Berkelouw Hornsby"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.8830,
        lng: 151.1570,
        name: "Berkelouw Leichhardt"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.8840,
        lng: 151.2230,
        name: "Berkelouw Paddington"
    },
    {
        city: "Sydney",
        state: "NSW",
        lat: -33.88266,
        lng: 151.22014,
        name: "Berkelouw Rose Bay"
    }
];

const TWU_TRANSPORT_STRIKE_LOCATIONS = [

    // ============================================
    // FEDEX
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.9386, lng: 151.1853, name: "FedEx Sydney (Botany)" },
    { city: "Melbourne", state: "VIC", lat: -37.6773, lng: 144.8400, name: "FedEx Melbourne (Melbourne Airport)" },
    { city: "Brisbane", state: "QLD", lat: -27.4188, lng: 153.0893, name: "FedEx Brisbane (Brisbane Airport)" },
    { city: "Perth", state: "WA", lat: COMPANY["FedEx"]["PER"][0], lng: COMPANY["FedEx"]["PER"][1], name: "FedEx Perth (Welshpool)" },

    // ============================================
    // BORDEREXPRESS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.8507, lng: 150.9130, name: "BorderExpress Sydney (Wetherill Park)" },
    { city: "Melbourne", state: "VIC", lat: -37.6990, lng: 144.8400, name: "BorderExpress Melbourne (Melbourne Airport)" },
    { city: "Brisbane", state: "QLD", lat: -27.5900, lng: 153.0900, name: "BorderExpress Brisbane (Underwood)" },
    { city: "Perth", state: "WA", lat: -31.9400, lng: 115.9600, name: "BorderExpress Perth (Perth Airport)" },

    // ============================================
    // K&S FREIGHTERS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.8500, lng: 151.0000, name: "K&S Freighters Sydney (Enfield)" },
    { city: "Melbourne", state: "VIC", lat: -37.8400, lng: 144.7300, name: "K&S Freighters/Chemtrans Melbourne (Truganina)" },
    { city: "Brisbane", state: "QLD", lat: -27.5700, lng: 153.0300, name: "K&S Freighters/Chemtrans Brisbane (Coopers Plains)" },
    { city: "Perth", state: "WA", lat: -31.9800, lng: 115.9500, name: "K&S Freighters Perth (Kewdale), Goldstar Transport Perth (Kewdale)" },

    // ============================================
    // SCT LOGISTICS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.7900, lng: 150.8700, name: "SCT Logistics Sydney (Minchinbury)" },
    { city: "Melbourne", state: "VIC", lat: -37.8500, lng: 144.7900, name: "SCT Logistics Melbourne (Laverton North)" },
    { city: "Brisbane", state: "QLD", lat: -27.7800, lng: 152.9900, name: "SCT Logistics Brisbane (Bromelton)" },
    { city: "Perth", state: "WA", lat: -31.9900, lng: 115.9900, name: "SCT Logistics Perth (Forrestfield)" },

    // ============================================
    // PFD FOOD SERVICES
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.8900, lng: 151.0600, name: "PFD Food Services Sydney (Chullora)" },
    { city: "Melbourne", state: "VIC", lat: -37.8900, lng: 145.2500, name: "PFD Food Services Melbourne (Knoxfield)" },
    { city: "Brisbane", state: "QLD", lat: -27.4100, lng: 153.1400, name: "PFD Food Services Brisbane (Lytton)" },
    { city: "Perth", state: "WA", lat: -32.0900, lng: 115.8900, name: "PFD Food Services Perth (Jandakot)" },

    // ============================================
    // SADLIERS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.8900, lng: 151.0900, name: "Sadliers Sydney (Belfield)" },
    { city: "Melbourne", state: "VIC", lat: -37.8300, lng: 144.8800, name: "Sadliers Melbourne (Spotswood)" },
    { city: "Brisbane", state: "QLD", lat: -27.4500, lng: 153.0600, name: "Sadliers Brisbane (Eagle Farm)" },
    { city: "Perth", state: "WA", lat: -31.9700, lng: 115.9500, name: "Sadliers Perth (Kewdale)" },

    // ============================================
    // GOLDSTAR TRANSPORT
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.9100, lng: 150.9500, name: "Goldstar Transport Sydney (Depot)" },
    { city: "Melbourne", state: "VIC", lat: -37.8100, lng: 144.8000, name: "Goldstar Transport Melbourne (Depot)" },
    { city: "Brisbane", state: "QLD", lat: -27.5000, lng: 153.0000, name: "Goldstar Transport Brisbane (Depot)" },
    //{ city: "Perth", state: "WA", lat: -31.9800, lng: 115.9500, name: "Goldstar Transport Perth (Kewdale)" },
    //Entry is same as K&S so combined

    // ============================================
    // QUBE LOGISTICS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.9491, lng: 150.9223, name: "Qube Logistics Sydney (Moorebank)" },
    { city: "Melbourne", state: "VIC", lat: -37.8100, lng: 144.9200, name: "Qube Logistics Melbourne (West Melbourne)" },
    { city: "Brisbane", state: "QLD", lat: -27.3735, lng: 153.1500, name: "Qube Logistics Brisbane (Port of Brisbane)" },
    { city: "Perth", state: "WA", lat: -32.0500, lng: 115.7500, name: "Qube Logistics Perth (Fremantle)" },

    // ============================================
    // K&S CHEMTRANS
    // ============================================
    { city: "Sydney", state: "NSW", lat: -33.9000, lng: 151.1000, name: "K&S ChemTrans Sydney (Botany)" },
    { city: "Perth", state: "WA", lat: -31.8800, lng: 116.0000, name: "K&S ChemTrans Perth (Hazelmere)" }
];

// ============================================
// VEOLIA AUSTRALIA SITES
// Source: Veolia ANZ "Our locations" and "Our facilities" pages (checked 30 Nov 2026).
// Coordinates geocoded from the published addresses via OpenStreetMap.
// "(approx.)" = only the road or suburb could be matched, not the exact site.
// Not listed: Ti Tree Bioenergy (QLD), SA thermal and liquid treatment plants
// (no address published).
// ============================================
const VEOLIA_LOCATIONS = [
    // NSW
    { city: "Pyrmont", state: "NSW", lat: -33.86776, lng: 151.19597, name: "Veolia Sydney Corporate Head Office", office: true },
    { city: "Camellia", state: "NSW", lat: -33.82031, lng: 151.04228, name: "Veolia EarthPower, 35 Grand Ave, Camellia" },
    { city: "Eastern Creek", state: "NSW", lat: -33.81390, lng: 150.85138, name: "Veolia Eastern Creek Resource Recovery Park, Wallgrove Rd (approx.)" },
    { city: "Spring Farm", state: "NSW", lat: -34.07142, lng: 150.74590, name: "Veolia Spring Farm Resource Recovery Park, 20 Barrow Rd (approx.)" },
    { city: "Tarago", state: "NSW", lat: -35.06276, lng: 149.57021, name: "Veolia Woodlawn Eco Precinct (Bioreactor & MBT), Tarago" },
    { city: "Clyde", state: "NSW", lat: -33.83514, lng: 151.01834, name: "Veolia Clyde Transfer Station (approx.)" },
    { city: "Greenacre", state: "NSW", lat: -33.90229, lng: 151.05855, name: "Veolia Greenacre Transfer Station, Anzac Rd (approx.)" },
    { city: "Banksmeadow", state: "NSW", lat: -33.95425, lng: 151.21571, name: "Veolia Banksmeadow Transfer Terminal (approx.)" },
    { city: "Matraville", state: "NSW", lat: -33.96980, lng: 151.23256, name: "Veolia Port Botany Transfer Station, 3/19 Military Rd, Matraville" },
    // VIC
    { city: "Southbank", state: "VIC", lat: -37.82959, lng: 144.97069, name: "Veolia VIC State Office, 324 St Kilda Rd", office: true },
    { city: "Dandenong South", state: "VIC", lat: -38.02075, lng: 145.23930, name: "Veolia Dandenong South Service Centre, 64-84 Waterview Cl" },
    { city: "Bulla", state: "VIC", lat: -37.60771, lng: 144.77212, name: "Veolia Bulla Organics Facility, 600 Sunbury Rd" },
    { city: "Dandenong South", state: "VIC", lat: -38.02203, lng: 145.19238, name: "Veolia Dandenong Composting Facility, 72 Ordish Rd" },
    { city: "Dandenong South", state: "VIC", lat: -38.03996, lng: 145.22798, name: "Veolia Taylors Road Resource Recovery Precinct, 890 Taylors Rd" },
    { city: "Brooklyn", state: "VIC", lat: -37.81411, lng: 144.84595, name: "Veolia Brooklyn Treatment Plant" },
    { city: "Shepparton", state: "VIC", lat: -36.38387, lng: 145.40604, name: "Veolia Shepparton Liquid (approx.)" },
    { city: "Corio", state: "VIC", lat: -38.07409, lng: 144.35865, name: "Veolia Corio Medical Waste Facility (approx.)" },
    // QLD
    { city: "Brisbane", state: "QLD", lat: -27.47038, lng: 153.02946, name: "Veolia QLD State Office, 133 Mary St", office: true },
    { city: "Archerfield", state: "QLD", lat: -27.57394, lng: 152.99763, name: "Veolia Archerfield Transfer Station, Beaufighter Ave" },
    { city: "Emerald", state: "QLD", lat: -23.52404, lng: 148.14532, name: "Veolia Emerald Resource Recovery Centre, 5 McCosker St" },
    // TAS
    { city: "Cambridge", state: "TAS", lat: -42.82970, lng: 147.47170, name: "Veolia Cambridge Waste & TAS State Office, 95 Kennedy Dr" },
    // SA
    { city: "Kilburn", state: "SA", lat: -34.86689, lng: 138.58363, name: "Veolia SA State Office, 500 Churchill Rd (approx.)", office: true },
    // WA
    { city: "Welshpool", state: "WA", lat: -31.98904, lng: 115.96289, name: "Veolia WA State Office, 116 Kurnall Rd", office: true },
    { city: "North Bannister", state: "WA", lat: -32.55682, lng: 116.42239, name: "Veolia North Bannister Resource Recovery Park, Albany Hwy (approx.)" },
    { city: "Bibra Lake", state: "WA", lat: -32.11097, lng: 115.80861, name: "Veolia Bibra Lake Resource Recovery Park, 65 Howson Way" },
    { city: "Landsdale", state: "WA", lat: -31.80180, lng: 115.84755, name: "Veolia Landsdale Resource Recovery Park, 15 Attwell St" },
    // NT
    { city: "East Arm", state: "NT", lat: -12.47383, lng: 130.90571, name: "Veolia NT State Office, 42 O'Sullivan Cct", office: true },
    { city: "Berrimah", state: "NT", lat: -12.43636, lng: 130.92269, name: "Veolia Darwin Depot, 5 Dennis Ct" }
];

// Operational (non-office) Veolia sites in NSW, QLD, VIC and TAS:
// the states covered by the TWU NSW/QLD/VIC/TAS branch.
const VEOLIA_TWU_EASTERN_SITES = VEOLIA_LOCATIONS.filter(l =>
    !l.office && ["NSW", "QLD", "VIC", "TAS"].includes(l.state));

// Centurion Transport Co. — sites from centurion.net.au/contact (Dec 2026). "(approx.)" = suburb-level coords.
const CENTURION_LOCATIONS = [
    // WA
    { city: "Perth Airport", state: "WA", lat: -31.94000, lng: 115.96700, name: "Centurion Head Office", address: "13 Yagine Close, Perth Airport (approx.)", office: true },
    { city: "Perth Airport", state: "WA", lat: -31.94000, lng: 115.96700, name: "Centurion Perth Depot", address: "13 Yagine Close, Perth Airport (approx.)" },
    { city: "Kewdale", state: "WA", lat: -31.97800, lng: 115.95100, name: "Centurion Kewdale Depot", address: "6 Mackay St (approx.)" },
    { city: "Albany", state: "WA", lat: -34.95599, lng: 117.88916, name: "Centurion Albany Depot", address: "13-21 Mallard Rd" },
    { city: "Broome", state: "WA", lat: -17.96500, lng: 122.23000, name: "Centurion Broome Depot", address: "5 De Castilla St, Minyirr (approx.)" },
    { city: "Carnarvon", state: "WA", lat: -24.88246, lng: 113.69874, name: "Centurion Carnarvon Depot", address: "50 Harbour Rd" },
    { city: "Bunbury", state: "WA", lat: -33.35849, lng: 115.66144, name: "Centurion Bunbury Depot", address: "8 Palmer Cres" },
    { city: "Kalgoorlie", state: "WA", lat: -30.77876, lng: 121.42688, name: "Centurion Kalgoorlie Depot", address: "Lot 8 Craig Rd, West Kalgoorlie" },
    { city: "Karratha", state: "WA", lat: -20.75546, lng: 116.76873, name: "Centurion Karratha Depot", address: "107 Exploration Dr, Gap Ridge" },
    { city: "Kununurra", state: "WA", lat: -15.78174, lng: 128.73579, name: "Centurion Kununurra Depot", address: "31 Bandicoot Dr" },
    { city: "Newman", state: "WA", lat: -23.37279, lng: 119.73138, name: "Centurion Newman Depot", address: "47 Woodstock St" },
    { city: "Port Hedland", state: "WA", lat: -20.36998, lng: 118.58948, name: "Centurion Port Hedland Depot", address: "2-4 Sandhill St, Wedgefield" },
    { city: "Tom Price", state: "WA", lat: -22.69384, lng: 117.79534, name: "Centurion Tom Price Depot", address: "Lot 12 Tom Price Railway Rd" },
    // QLD
    { city: "Brisbane", state: "QLD", lat: -27.58300, lng: 152.95000, name: "Centurion Brisbane Depot", address: "514 Boundary Rd, Richlands (approx.)" },
    { city: "Emerald", state: "QLD", lat: -23.50468, lng: 148.15126, name: "Centurion Emerald Depot", address: "11 Industrial Dr" },
    { city: "Gladstone", state: "QLD", lat: -23.87958, lng: 151.27597, name: "Centurion Gladstone Depot", address: "6 Soppa St, Toolooa" },
    { city: "Gladstone", state: "QLD", lat: -23.84267, lng: 151.25584, name: "Centurion Gladstone DG Office", address: "100 Goondoon St", office: true },
    { city: "Mackay", state: "QLD", lat: -21.18300, lng: 149.16700, name: "Centurion Mackay Depot", address: "428 Milton St, Paget (approx.)" },
    { city: "Rockhampton", state: "QLD", lat: -23.33211, lng: 150.50309, name: "Centurion Rockhampton Depot 1", address: "4 Waurn St, Kawana" },
    { city: "Rockhampton", state: "QLD", lat: -23.34616, lng: 150.50715, name: "Centurion Rockhampton Depot 2", address: "18 Power St, Kawana" },
    { city: "Townsville", state: "QLD", lat: -19.35000, lng: 146.75000, name: "Centurion Townsville Depot", address: "2 Penelope Rd, Stuart (approx.)" },
    { city: "Mount Isa", state: "QLD", lat: -20.72600, lng: 139.49400, name: "Centurion Mount Isa Depot", address: "23-25 Northridge Rd (approx.)" },
    { city: "Cloncurry", state: "QLD", lat: -20.70400, lng: 140.50500, name: "Centurion Cloncurry Depot", address: "Lot 4/5 Sir Hudson Fysh Dr (approx.)" },
    { city: "Yarwun", state: "QLD", lat: -23.85000, lng: 151.20000, name: "Centurion Yarwun Depot", address: "cnr Quarry Rd & Calliope River Rd, West Stowe (approx.)" },
    { city: "Helidon", state: "QLD", lat: -27.55000, lng: 152.13300, name: "Centurion Helidon Depot", address: "414 Airforce Rd (approx.)" },
    { city: "Gracemere", state: "QLD", lat: -23.43300, lng: 150.45000, name: "Centurion Gracemere Depot", address: "Lot 102 Douglas St (approx.)" },
    // NT
    { city: "Darwin", state: "NT", lat: -12.50000, lng: 130.90000, name: "Centurion Darwin Depot", address: "15 Dawson St, East Arm (approx.)" },
    { city: "Alice Springs", state: "NT", lat: -23.70000, lng: 133.88000, name: "Centurion Alice Springs Depot", address: "23 Ghan Rd, Ciccone (approx.)" },
    { city: "Alice Springs", state: "NT", lat: -23.71000, lng: 133.87500, name: "Centurion Alice Springs 2nd Branch", address: "285 Stuart Hwy (approx.)" },
    // SA
    { city: "Adelaide", state: "SA", lat: -34.85000, lng: 138.55000, name: "Centurion Adelaide Depot", address: "563 Grand Junction Rd, Wingfield (approx.)" },
    // VIC
    { city: "Melbourne", state: "VIC", lat: -37.68300, lng: 144.95000, name: "Centurion Melbourne Depot", address: "7-11 Somerton Park Dr, Campbellfield (approx.)" },
    { city: "Wangaratta", state: "VIC", lat: -36.36632, lng: 146.31187, name: "Centurion Wangaratta Depot", address: "12 Newman St" },
    { city: "Melbourne", state: "VIC", lat: -37.83300, lng: 144.97200, name: "Centurion Melbourne Corporate Office", address: "Level 8, 390 St Kilda Rd (approx.)", office: true },
    // NSW
    { city: "Newcastle", state: "NSW", lat: -32.85000, lng: 151.75000, name: "Centurion Newcastle Depot", address: "26 Sandpiper Cl, Kooragang (approx.)" },
];
const CENTURION_SITES = CENTURION_LOCATIONS.filter(l => !l.office);

// Export globally
window.CITY_COORDS = CITY_COORDS;
window.VICLoc = VICLoc;
window.CANLoc = CANLoc;
window.WALoc = WALoc;
window.COMPANY = COMPANY;
window.ADL = ADL;
window.MELB = MELB;
window.BRIS = BRIS;
window.PER = PER;
window.SYD = SYD;
window.MINE = MINE;
window.REF = REF;
window.CAN = CAN;
window.SA = SA;
window.WA = WA;
window.QLD = QLD;
window.TAS = TAS;
window.VIC = VIC;
window.NSW = NSW;
window.PORT = PORT;
window.UNI = UNI;
window.POWER = POWER;
window.HOSP = HOSP;
window.LIB = LIB;
window.SPECIFIC = SPECIFIC;
window.VEOLIA_LOCATIONS = VEOLIA_LOCATIONS;
window.VEOLIA_TWU_EASTERN_SITES = VEOLIA_TWU_EASTERN_SITES;
window.CENTURION_LOCATIONS = CENTURION_LOCATIONS;
window.CENTURION_SITES = CENTURION_SITES;

// Make variables accessible to the CSV utility
/* Object.assign(window, {
  CITY_COORDS, COMPANY,
  MELB, BRIS, PER, SYD, MINE, REF, CAN,
  SA, WA, QLD, TAS, VIC, PORT, UNI, POWER, HOSP,
  RAFFWUBOOKSTORE_LOCATIONS, TWU_TRANSPORT_STRIKE_LOCATIONS,
  STRIKE_DATA,
  VICLoc, CANLoc, WALoc, ADL, LIB, SPECIFIC
}); */



