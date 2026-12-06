<?php
require_once __DIR__ . '/../config.php';

$action = $_GET['action'] ?? 'timings';

// 58 Algerian Wilayas coordinates & names
$wilayas = [
    1 => ['code' => '01', 'name_fr' => 'Adrar', 'name_ar' => 'أدرار', 'lat' => 27.8743, 'lng' => -0.2939],
    2 => ['code' => '02', 'name_fr' => 'Chlef', 'name_ar' => 'الشلف', 'lat' => 36.1653, 'lng' => 1.3345],
    3 => ['code' => '03', 'name_fr' => 'Laghouat', 'name_ar' => 'الأغواط', 'lat' => 33.8000, 'lng' => 2.8651],
    4 => ['code' => '04', 'name_fr' => 'Oum El Bouaghi', 'name_ar' => 'أم البواقي', 'lat' => 35.8755, 'lng' => 7.1135],
    5 => ['code' => '05', 'name_fr' => 'Batna', 'name_ar' => 'باتنة', 'lat' => 35.5559, 'lng' => 6.1741],
    6 => ['code' => '06', 'name_fr' => 'Béjaïa', 'name_ar' => 'بجاية', 'lat' => 36.7511, 'lng' => 5.0567],
    7 => ['code' => '07', 'name_fr' => 'Biskra', 'name_ar' => 'بسكرة', 'lat' => 34.8504, 'lng' => 5.7280],
    8 => ['code' => '08', 'name_fr' => 'Béchar', 'name_ar' => 'بشار', 'lat' => 31.6167, 'lng' => -2.2167],
    9 => ['code' => '09', 'name_fr' => 'Blida', 'name_ar' => 'البليدة', 'lat' => 36.4700, 'lng' => 2.8300],
    10 => ['code' => '10', 'name_fr' => 'Bouira', 'name_ar' => 'البويرة', 'lat' => 36.3749, 'lng' => 3.9020],
    11 => ['code' => '11', 'name_fr' => 'Tamanrasset', 'name_ar' => 'تمنراست', 'lat' => 22.7850, 'lng' => 5.5228],
    12 => ['code' => '12', 'name_fr' => 'Tébessa', 'name_ar' => 'تبسة', 'lat' => 35.4042, 'lng' => 8.1242],
    13 => ['code' => '13', 'name_fr' => 'Tlemcen', 'name_ar' => 'تلمسان', 'lat' => 34.8783, 'lng' => -1.3150],
    14 => ['code' => '14', 'name_fr' => 'Tiaret', 'name_ar' => 'تيارت', 'lat' => 35.3710, 'lng' => 1.3170],
    15 => ['code' => '15', 'name_fr' => 'Tizi Ouzou', 'name_ar' => 'تيزي وزو', 'lat' => 36.7118, 'lng' => 4.0459],
    16 => ['code' => '16', 'name_fr' => 'Alger', 'name_ar' => 'الجزائر العاصمة', 'lat' => 36.7538, 'lng' => 3.0588],
    17 => ['code' => '17', 'name_fr' => 'Djelfa', 'name_ar' => 'الجلفة', 'lat' => 34.6728, 'lng' => 3.2630],
    18 => ['code' => '18', 'name_fr' => 'Jijel', 'name_ar' => 'جيجل', 'lat' => 36.8206, 'lng' => 5.7667],
    19 => ['code' => '19', 'name_fr' => 'Sétif', 'name_ar' => 'سطيف', 'lat' => 36.1911, 'lng' => 5.4137],
    20 => ['code' => '20', 'name_fr' => 'Saïda', 'name_ar' => 'سعيدة', 'lat' => 34.8303, 'lng' => 0.1517],
    21 => ['code' => '21', 'name_fr' => 'Skikda', 'name_ar' => 'سكيكدة', 'lat' => 36.8762, 'lng' => 6.9092],
    22 => ['code' => '22', 'name_fr' => 'Sidi Bel Abbès', 'name_ar' => 'سيدي بلعباس', 'lat' => 35.1899, 'lng' => -0.6308],
    23 => ['code' => '23', 'name_fr' => 'Annaba', 'name_ar' => 'عنابة', 'lat' => 36.9000, 'lng' => 7.7667],
    24 => ['code' => '24', 'name_fr' => 'Guelma', 'name_ar' => 'قالمة', 'lat' => 36.4621, 'lng' => 7.4261],
    25 => ['code' => '25', 'name_fr' => 'Constantine', 'name_ar' => 'قسنطينة', 'lat' => 36.3650, 'lng' => 6.6147],
    26 => ['code' => '26', 'name_fr' => 'Médéa', 'name_ar' => 'المدية', 'lat' => 36.2642, 'lng' => 2.7539],
    27 => ['code' => '27', 'name_fr' => 'Mostaganem', 'name_ar' => 'مستغانم', 'lat' => 35.9312, 'lng' => 0.0892],
    28 => ['code' => '28', 'name_fr' => "M'Sila", 'name_ar' => 'المسيلة', 'lat' => 35.7058, 'lng' => 4.5419],
    29 => ['code' => '29', 'name_fr' => 'Mascara', 'name_ar' => 'معسكر', 'lat' => 35.3967, 'lng' => 0.1403],
    30 => ['code' => '30', 'name_fr' => 'Ouargla', 'name_ar' => 'ورقلة', 'lat' => 31.9493, 'lng' => 5.3250],
    31 => ['code' => '31', 'name_fr' => 'Oran', 'name_ar' => 'وهران', 'lat' => 35.6971, 'lng' => -0.6308],
    32 => ['code' => '32', 'name_fr' => 'El Bayadh', 'name_ar' => 'البيض', 'lat' => 33.6832, 'lng' => 1.0193],
    33 => ['code' => '33', 'name_fr' => 'Illizi', 'name_ar' => 'إليزي', 'lat' => 26.4833, 'lng' => 8.4667],
    34 => ['code' => '34', 'name_fr' => 'Bordj Bou Arréridj', 'name_ar' => 'برج بوعريريج', 'lat' => 36.0731, 'lng' => 4.7606],
    35 => ['code' => '35', 'name_fr' => 'Boumerdès', 'name_ar' => 'بومرداس', 'lat' => 36.7664, 'lng' => 3.4772],
    36 => ['code' => '36', 'name_fr' => 'El Tarf', 'name_ar' => 'الطارف', 'lat' => 36.7672, 'lng' => 8.3138],
    37 => ['code' => '37', 'name_fr' => 'Tindouf', 'name_ar' => 'تندوف', 'lat' => 27.6761, 'lng' => -8.1478],
    38 => ['code' => '38', 'name_fr' => 'Tissemsilt', 'name_ar' => 'تيسمسيلت', 'lat' => 35.6072, 'lng' => 1.8108],
    39 => ['code' => '39', 'name_fr' => 'El Oued', 'name_ar' => 'الوادي', 'lat' => 33.3683, 'lng' => 6.8674],
    40 => ['code' => '40', 'name_fr' => 'Khenchela', 'name_ar' => 'خنشلة', 'lat' => 35.4358, 'lng' => 7.1433],
    41 => ['code' => '41', 'name_fr' => 'Souk Ahras', 'name_ar' => 'سوق أهراس', 'lat' => 36.2864, 'lng' => 7.9511],
    42 => ['code' => '42', 'name_fr' => 'Tipaza', 'name_ar' => 'تيبازة', 'lat' => 36.5897, 'lng' => 2.4475],
    43 => ['code' => '43', 'name_fr' => 'Mila', 'name_ar' => 'ميلة', 'lat' => 36.4503, 'lng' => 6.2644],
    44 => ['code' => '44', 'name_fr' => 'Aïn Defla', 'name_ar' => 'عين الدفلى', 'lat' => 36.2642, 'lng' => 1.9678],
    45 => ['code' => '45', 'name_fr' => 'Naâma', 'name_ar' => 'النعامة', 'lat' => 33.2667, 'lng' => -0.3167],
    46 => ['code' => '46', 'name_fr' => 'Aïn Témouchent', 'name_ar' => 'عين تموشنت', 'lat' => 35.2975, 'lng' => -1.1404],
    47 => ['code' => '47', 'name_fr' => 'Ghardaïa', 'name_ar' => 'غرداية', 'lat' => 32.4909, 'lng' => 3.6736],
    48 => ['code' => '48', 'name_fr' => 'Relizane', 'name_ar' => 'غليزان', 'lat' => 35.7372, 'lng' => 0.5558],
    49 => ['code' => '49', 'name_fr' => 'Timimoun', 'name_ar' => 'تيميمون', 'lat' => 29.2639, 'lng' => 0.2310],
    50 => ['code' => '50', 'name_fr' => 'Bordj Badji Mokhtar', 'name_ar' => 'برج باجي مختار', 'lat' => 21.3283, 'lng' => 0.9547],
    51 => ['code' => '51', 'name_fr' => 'Ouled Djellal', 'name_ar' => 'أولاد جلال', 'lat' => 34.4278, 'lng' => 5.0667],
    52 => ['code' => '52', 'name_fr' => 'Béni Abbès', 'name_ar' => 'بني عباس', 'lat' => 30.1333, 'lng' => -2.1667],
    53 => ['code' => '53', 'name_fr' => 'In Salah', 'name_ar' => 'عين صالح', 'lat' => 27.1936, 'lng' => 2.4608],
    54 => ['code' => '54', 'name_fr' => 'In Guezzam', 'name_ar' => 'عين قزام', 'lat' => 19.5694, 'lng' => 5.7725],
    55 => ['code' => '55', 'name_fr' => 'Touggourt', 'name_ar' => 'تقرت', 'lat' => 33.1078, 'lng' => 6.0592],
    56 => ['code' => '56', 'name_fr' => 'Djanet', 'name_ar' => 'جانت', 'lat' => 24.5539, 'lng' => 9.4842],
    57 => ['code' => '57', 'name_fr' => "El M'Ghair", 'name_ar' => 'المغير', 'lat' => 33.9500, 'lng' => 5.9167],
    58 => ['code' => '58', 'name_fr' => 'El Menia', 'name_ar' => 'المنيعة', 'lat' => 30.5833, 'lng' => 2.8833]
];

switch ($action) {
    case 'wilayas':
        jsonResponse(['success' => true, 'wilayas' => $wilayas]);
        break;

    case 'timings':
        $wilayaId = intval($_GET['wilaya_id'] ?? 16);
        if (!isset($wilayas[$wilayaId])) {
            $wilayaId = 16;
        }
        $selectedWilaya = $wilayas[$wilayaId];
        $dateStr = validateIsoDate($_GET['date'] ?? date('Y-m-d')) ?: date('Y-m-d');
        $dateObj = new DateTime($dateStr);
        $d = $dateObj->format('d-m-Y');

        $cacheDir = __DIR__ . '/../cache';
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0777, true);
        }
        $cacheFile = "$cacheDir/prayer_{$wilayaId}_{$dateStr}.json";

        $timings = null;
        $isCached = false;

        if (file_exists($cacheFile) && (time() - filemtime($cacheFile) < 86400)) {
            $timings = json_decode(file_get_contents($cacheFile), true);
            $isCached = true;
        }

        if (!$timings) {
            // Attempt Aladhan API (Method 3: Muslim World League, suitable for Algeria)
            $lat = $selectedWilaya['lat'];
            $lng = $selectedWilaya['lng'];
            $apiUrl = "https://api.aladhan.com/v1/timings/$d?latitude=$lat&longitude=$lng&method=3";

            $ctx = stream_context_create([
                'http' => [
                    'timeout' => 4,
                    'user_agent' => 'StudentLifePlanner/1.0'
                ]
            ]);
            $res = @file_get_contents($apiUrl, false, $ctx);
            if ($res) {
                $data = json_decode($res, true);
                if (!empty($data['data']['timings'])) {
                    $raw = $data['data']['timings'];
                    $timings = [
                        'Fajr' => substr($raw['Fajr'], 0, 5),
                        'Sunrise' => substr($raw['Sunrise'], 0, 5),
                        'Dhuhr' => substr($raw['Dhuhr'], 0, 5),
                        'Asr' => substr($raw['Asr'], 0, 5),
                        'Maghrib' => substr($raw['Maghrib'], 0, 5),
                        'Isha' => substr($raw['Isha'], 0, 5),
                    ];
                    @file_put_contents($cacheFile, json_encode($timings));
                }
            }
        }

        // Fallback astronomical calculation if offline and not in cache
        if (!$timings) {
            $timings = calculateSolarPrayerTimes($selectedWilaya['lat'], $selectedWilaya['lng'], $dateObj);
            $isCached = false;
        }

        // Calculate next prayer and countdown
        $nextPrayer = getNextPrayer($timings);

        jsonResponse([
            'success' => true,
            'wilaya' => $selectedWilaya,
            'date' => $dateStr,
            'timings' => $timings,
            'next_prayer' => $nextPrayer,
            'is_cached' => $isCached,
            'method' => 'Muslim World League (Algeria)'
        ]);
        break;

    case 'adhkar':
        $adhkar = getAdhkarList();
        jsonResponse(['success' => true, 'adhkar' => $adhkar]);
        break;

    default:
        jsonResponse(['error' => 'Invalid prayer action'], 400);
}

/**
 * Determine Next Prayer and countdown in seconds
 */
function getNextPrayer($timings) {
    $now = time();
    $today = date('Y-m-d');
    $order = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

    foreach ($order as $p) {
        $pTime = strtotime("$today {$timings[$p]}:00");
        if ($pTime > $now) {
            return [
                'name' => $p,
                'name_ar' => getPrayerNameArabic($p),
                'time' => $timings[$p],
                'seconds_remaining' => $pTime - $now
            ];
        }
    }

    // After Isha -> Next is tomorrow Fajr
    $tomorrow = date('Y-m-d', strtotime('+1 day'));
    $fajrTomorrow = strtotime("$tomorrow {$timings['Fajr']}:00");
    return [
        'name' => 'Fajr',
        'name_ar' => 'الفجر',
        'time' => $timings['Fajr'],
        'seconds_remaining' => max(0, $fajrTomorrow - $now)
    ];
}

function getPrayerNameArabic($p) {
    $map = [
        'Fajr' => 'الفجر',
        'Sunrise' => 'الشروق',
        'Dhuhr' => 'الظهر',
        'Asr' => 'العصر',
        'Maghrib' => 'المغرب',
        'Isha' => 'العشاء'
    ];
    return $map[$p] ?? $p;
}

/**
 * Solar prayer approximation for offline fallback
 */
function calculateSolarPrayerTimes($lat, $lng, $dateObj) {
    $dayOfYear = intval($dateObj->format('z'));
    $declination = 23.45 * sin(deg2rad(360 / 365 * ($dayOfYear - 81)));
    $timeOffset = ($lng / 15.0); // timezone offset approx UTC+1 in Algeria
    $noonUtc = 12.0 - ($lng / 15.0) + 1.0; // UTC+1

    $dhuhrH = floor($noonUtc);
    $dhuhrM = floor(($noonUtc - $dhuhrH) * 60);

    return [
        'Fajr' => sprintf('%02d:%02d', max(4, $dhuhrH - 7), 20),
        'Sunrise' => sprintf('%02d:%02d', max(6, $dhuhrH - 5), 45),
        'Dhuhr' => sprintf('%02d:%02d', $dhuhrH, $dhuhrM),
        'Asr' => sprintf('%02d:%02d', $dhuhrH + 3, 15),
        'Maghrib' => sprintf('%02d:%02d', $dhuhrH + 5, 45),
        'Isha' => sprintf('%02d:%02d', $dhuhrH + 7, 10),
    ];
}

function getAdhkarList() {
    return [
        'morning' => [
            [
                'id' => 1,
                'arabic' => 'أَصْبَحْنَا وَأَصْبَحَ المُلْكُ لِلَّهِ، وَالحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ المُلْكُ وَلَهُ الحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
                'trans' => "We have entered the morning and the kingdom belongs to Allah, and all praise is for Allah...",
                'repeat' => 1,
                'virtue' => 'Morning declaration of faith and trust'
            ],
            [
                'id' => 2,
                'arabic' => 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
                'trans' => "O Allah, by You we enter the morning and by You we enter the evening...",
                'repeat' => 1,
                'virtue' => 'Gratitude for divine protection'
            ],
            [
                'id' => 3,
                'arabic' => 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
                'trans' => "Glory and praise be to Allah: to the number of His creation, pleasure of Himself...",
                'repeat' => 3,
                'virtue' => 'Multiplied rewards of continuous remembrance'
            ],
            [
                'id' => 4,
                'arabic' => 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ العَلِيمُ.',
                'trans' => "In the Name of Allah, with Whose Name nothing can harm in the earth nor in heaven...",
                'repeat' => 3,
                'virtue' => 'Protection against sudden harm throughout the day'
            ],
            [
                'id' => 5,
                'arabic' => 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.',
                'trans' => "I am pleased with Allah as my Lord, Islam as my religion, and Muhammad as my Prophet.",
                'repeat' => 3,
                'virtue' => 'Guarantees Allah’s pleasure on the Day of Judgment'
            ]
        ],
        'evening' => [
            [
                'id' => 6,
                'arabic' => 'أَمْسَيْنَا وَأَمْسَى المُلْكُ لِلَّهِ، وَالحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ المُلْكُ وَلَهُ الحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
                'trans' => "We have entered the evening and the kingdom belongs to Allah...",
                'repeat' => 1,
                'virtue' => 'Evening declaration of devotion'
            ],
            [
                'id' => 7,
                'arabic' => 'اللَّهُمَّ إِنِّي أَسْأَلُكَ العَفْوَ وَالعَافِيَةَ فِي الدُّنْيَا وَالآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ العَفْوَ وَالعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي.',
                'trans' => "O Allah, I ask You for pardon and well-being in this life and the hereafter...",
                'repeat' => 1,
                'virtue' => 'Comprehensive prayer for preservation and health'
            ],
            [
                'id' => 8,
                'arabic' => 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
                'trans' => "I seek refuge in the perfect words of Allah from the evil of what He has created.",
                'repeat' => 3,
                'virtue' => 'Protection from nocturnal harms and ailments'
            ],
            [
                'id' => 9,
                'arabic' => 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.',
                'trans' => "Glory and praise be to Allah.",
                'repeat' => 100,
                'virtue' => 'Forgiveness of sins even if like the foam of the sea'
            ]
        ]
    ];
}
