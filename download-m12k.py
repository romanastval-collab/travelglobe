#!/usr/bin/env python3
"""Download the pinned Travel Lights Mac-QA bundle, resumable per file.
No external Python packages, no execution of downloaded scripts, no repository writes.
"""
import argparse
import concurrent.futures
import hashlib
import http.client
import os
from pathlib import Path, PurePosixPath
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = 'https://raw.githubusercontent.com/romanastval-collab/travelglobe/efb623724e41944fc78b0457b6658afc86afe06d/'
# Pinned public QA tree. Git blob hashes include the size header.
FILES = [
    ['Mac-QA/MAC-QA-README.txt', 3476, 'c29245b9f03dd6f72958d2f48662c0dab586d130', '100644'],
    ['Mac-QA/RUN-M12k-Mac.command', 1134, '045a56479443417b719d291de90f7845584fc18c', '100755'],
    ['Mac-QA/native_qa.py', 14100, 'cc0ef7552cfb6594ab1c3aa27151d8d21e5c4917', '100644'],
    ['Mac-QA/preview/M10-PREVIEW.txt', 174, 'f5f5f03be9f3b6628214a8889c180ab9cf7399a1', '100644'],
    ['Mac-QA/preview/M11-PREVIEW.txt', 226, '644e58697915fcc847fcca4076f0a5f3c6193174', '100644'],
    ['Mac-QA/preview/M12-PREVIEW.txt', 217, '7d4423dbe658f7d17b5431e471daac41cf39ea10', '100644'],
    ['Mac-QA/preview/M12B-PREVIEW.txt', 280, '319e01a7b0f5e5816772b389ef47e7c4b0610aad', '100644'],
    ['Mac-QA/preview/M12F-PREVIEW.txt', 245, '02e85a8393d6f35898b3383883d17e8965eb53d9', '100644'],
    ['Mac-QA/preview/M12G-PREVIEW.txt', 195, '1bd0fbbb9eb62db09e2e8fa763172bfe45018866', '100644'],
    ['Mac-QA/preview/M12H-PREVIEW.txt', 194, '89109ee5b37a2a8a91b3e25234e79c5cb991e291', '100644'],
    ['Mac-QA/preview/M12I-PREVIEW.txt', 175, 'f768f9a43bd4e5b8f11c8531fb3c76f15a63a004', '100644'],
    ['Mac-QA/preview/M12J-PREVIEW.txt', 204, 'b44a6e77ac1c769924488f0adcce8b733ab5da67', '100644'],
    ['Mac-QA/preview/M12K-PREVIEW.txt', 244, '5021d1cd4441d5d74986c90a7135bb0874da8cf0', '100644'],
    ['Mac-QA/preview/M6-PREVIEW.txt', 377, 'cd7309937da49983b1cbc27612ff52cf36930249', '100644'],
    ['Mac-QA/preview/M7-PREVIEW.txt', 191, '5cda84c244e45dd94aedc4b23b9a4ae572639216', '100644'],
    ['Mac-QA/preview/M8-PREVIEW.txt', 217, '2b3bdde0cd5ad0e14f13dc491cfe32fcc71460a7', '100644'],
    ['Mac-QA/preview/M9-PREVIEW.txt', 137, '25c8be4814442cc379843fe12d7e271d8500127f', '100644'],
    ['Mac-QA/preview/comets401-baseline.mjs', 932, '9f7da2c0d588a5f20c539007d28183c42e997c81', '100644'],
    ['Mac-QA/preview/css/app.css', 290516, 'd8db2e0f2dbdff9b24e86b5e31402d2d367be299', '100644'],
    ['Mac-QA/preview/css/art.css', 21017, 'a53045f6f2591ef4003b2e1d34ddb50c6a008784', '100644'],
    ['Mac-QA/preview/css/dawn.css', 9252, '07e7894a3d78782542ec87e2d2a5384aabb1eedb', '100644'],
    ['Mac-QA/preview/css/home382.css', 2381, 'bfb68cb2c5ee5aca8dae6b2c29c5fdeff6b45741', '100644'],
    ['Mac-QA/preview/css/light.css', 12906, '2aa1114dd75e3c20166ffc48920725999dd1882d', '100644'],
    ['Mac-QA/preview/css/rim395.css', 834, '9ea390395187527cb2aab198575c3a8eab92bce8', '100644'],
    ['Mac-QA/preview/css/sky396.css', 1145, '6dae7dd943f8161cfdf339d1391ebdbf0beb1d5d', '100644'],
    ['Mac-QA/preview/css/sky400.css', 698, '93eb9138ed34c510d06449db34db46dfdf29d898', '100644'],
    ['Mac-QA/preview/css/sky401.css', 1395, 'ca1ee17643f64da339afd97ef764be5850c4e01b', '100644'],
    ['Mac-QA/preview/css/still388.css', 1332, '3a0e12a277bf835f0b1ef0dbec6d66f0023a9be6', '100644'],
    ['Mac-QA/preview/css/still389.css', 2966, 'e820c0fc93634c4fbec62e7646b693fa32e29819', '100644'],
    ['Mac-QA/preview/css/surfaces390.css', 861, 'bc93b383277e061d4b9068acb64b9676f8feb066', '100644'],
    ['Mac-QA/preview/css/tabbar.css', 7514, 'fc3855152d7e5d6b06c9b924f648fcf827831294', '100644'],
    ['Mac-QA/preview/data/area.json', 3294, 'fae0df56317d240da273efdc247e32c9820113fd', '100644'],
    ['Mac-QA/preview/data/borders-hi.json', 853312, '77eb41600bbb2285e35fc58d3448ad07529261d3', '100644'],
    ['Mac-QA/preview/data/borders-lo.json', 206774, '6fa95e1e7538a060bec16961c724f5f857e2eb30', '100644'],
    ['Mac-QA/preview/data/capitals.json', 7552, 'e4e5b39f29b02d35d5387dc2724a174b2d4828df', '100644'],
    ['Mac-QA/preview/data/catalog.json', 43347, '1efd7b75c98b0c0feda6466ba0cccdcff4ce9d13', '100644'],
    ['Mac-QA/preview/data/geo/c1_0_0.json', 6477, '5ca48e5f9822b2e44538ba3aaf6c5ac1e769b1f7', '100644'],
    ['Mac-QA/preview/data/geo/c1_0_1.json', 97222, '75f9face8d1eb4f704228358620e41e7bf1961e5', '100644'],
    ['Mac-QA/preview/data/geo/c1_1_0.json', 63666, '015351eed03815b4b21e57fce96807a79fe9e9b6', '100644'],
    ['Mac-QA/preview/data/geo/c1_1_1.json', 121398, '9df2586019097f4f00c39ad2d94db601195f313b', '100644'],
    ['Mac-QA/preview/data/geo/c1_2_0.json', 30411, '1fd9ff66a76cdd9b1c2a1fe76c62a1b235814b44', '100644'],
    ['Mac-QA/preview/data/geo/c1_2_1.json', 175011, 'c9b3653fc252e0b235615f2596a5456054291959', '100644'],
    ['Mac-QA/preview/data/geo/c1_3_0.json', 73356, 'd1c4c0709798b6aa29ed89eaf4b92d4a4fd7d2c4', '100644'],
    ['Mac-QA/preview/data/geo/c1_3_1.json', 119022, '48639dd9186fbdfeb7699dde2a2be249271cec3e', '100644'],
    ['Mac-QA/preview/data/geo/c2_0_0.json', 2958, '2922582ebb18e1f5e86a9294474b74e7887718cb', '100644'],
    ['Mac-QA/preview/data/geo/c2_0_1.json', 11416, 'a723551951e1d4c55736310dde32e4f92e00479c', '100644'],
    ['Mac-QA/preview/data/geo/c2_0_2.json', 4044, '0d521be3594575b0f726b892063588d479bb32b3', '100644'],
    ['Mac-QA/preview/data/geo/c2_0_3.json', 80782, '51ee841025d88ec070620bfff9db9f353a56d9d4', '100644'],
    ['Mac-QA/preview/data/geo/c2_1_0.json', 4018, '6d0b7f0cca0ef0519085dd8030cbe5268b331eca', '100644'],
    ['Mac-QA/preview/data/geo/c2_1_1.json', 1468, 'ecc91fcf07123b5db26b8acd06f0674494de4ca4', '100644'],
    ['Mac-QA/preview/data/geo/c2_1_2.json', 112039, 'ddecd2b32066c22def06e4e9ccc4f87c09cfeb6b', '100644'],
    ['Mac-QA/preview/data/geo/c2_1_3.json', 253044, '6babab4315681babe0e37f9e5ff1c7729adb462c', '100644'],
    ['Mac-QA/preview/data/geo/c2_2_0.json', 55159, '3902d661634e56a4f19bde8b17297903830c7b6e', '100644'],
    ['Mac-QA/preview/data/geo/c2_2_1.json', 177661, 'e31978744e4dcc1061500b5b97e1ebdaf1bfb3bb', '100644'],
    ['Mac-QA/preview/data/geo/c2_2_2.json', 153369, '52afb5267ef55865ab5ddf0bd04ba0864b88283c', '100644'],
    ['Mac-QA/preview/data/geo/c2_2_3.json', 175562, '3208268bbe39671ea322c8bfe7c3923ac26f89e3', '100644'],
    ['Mac-QA/preview/data/geo/c2_3_0.json', 4327, 'db34a588e1ec6e2f3dc6061c157e45e236058c8c', '100644'],
    ['Mac-QA/preview/data/geo/c2_3_1.json', 13589, 'c09e4fb69a227a30a93f3a1789a89c27a60f4971', '100644'],
    ['Mac-QA/preview/data/geo/c2_3_2.json', 83362, 'd84cf5108b3d414a9f179ab4cd3e0bbf8880b13e', '100644'],
    ['Mac-QA/preview/data/geo/c2_3_3.json', 102686, '3f95628bf6b49f983fc4cfa91851201c16ab8c14', '100644'],
    ['Mac-QA/preview/data/geo/c2_4_0.json', 1199, 'c3a906e91dd368e091f0d373ac322f9ab7bbdbc3', '100644'],
    ['Mac-QA/preview/data/geo/c2_4_1.json', 115100, '1d722a8bd301fc945d7c2f0e25e6829566caac57', '100644'],
    ['Mac-QA/preview/data/geo/c2_4_2.json', 202464, '2e543b0a61c2312c4c05de2cbf5d31c7a23055f8', '100644'],
    ['Mac-QA/preview/data/geo/c2_4_3.json', 279706, 'a4fc04421974dbb4eda7999b207ba25e3bb31be7', '100644'],
    ['Mac-QA/preview/data/geo/c2_5_0.json', 3518, '5bf9cf71642b93819684facc2636372d1f0a6301', '100644'],
    ['Mac-QA/preview/data/geo/c2_5_1.json', 10371, '256cbaa9bbe3d33d0cd14f93ec9ec42f573a9a90', '100644'],
    ['Mac-QA/preview/data/geo/c2_5_2.json', 170575, 'c5b8d46a5db8543a259904d27f33ab1149474a58', '100644'],
    ['Mac-QA/preview/data/geo/c2_5_3.json', 97456, '289a126d05ab364e263ee15ba86b642426f2770c', '100644'],
    ['Mac-QA/preview/data/geo/c2_6_0.json', 1137, 'b7ba9555bedc889014cebf25c992f0e71ef86f3d', '100644'],
    ['Mac-QA/preview/data/geo/c2_6_1.json', 98819, '27c656bb6cf408da91533beba0409ae81b202649', '100644'],
    ['Mac-QA/preview/data/geo/c2_6_2.json', 302470, '65bdbf9c39e5e238ace22a2b02b72a023d77563b', '100644'],
    ['Mac-QA/preview/data/geo/c2_6_3.json', 150934, '2c941e80be480065c5bcfd33b9526e0a8b51402d', '100644'],
    ['Mac-QA/preview/data/geo/c2_7_0.json', 63452, 'a949b7391ddfe7d96115db8df3464542567e7245', '100644'],
    ['Mac-QA/preview/data/geo/c2_7_1.json', 94012, '04a7a56419b7a51608b62e0454f5f29dd421be09', '100644'],
    ['Mac-QA/preview/data/geo/c2_7_2.json', 21119, '7ca8b54e3b3f28a79e42dc042412ebb7540d24f9', '100644'],
    ['Mac-QA/preview/data/geo/c2_7_3.json', 26383, '942165ea820b5bbc24b09c889f42009724a33c55', '100644'],
    ['Mac-QA/preview/data/geo/index.json', 396163, '1da1d032cc9d76a6de2e8c545ec82037f72b8370', '100644'],
    ['Mac-QA/preview/data/geo/rivers-eu.json', 632981, '23cb53bc5bfad51419da3d8aa2b8561526e5e45d', '100644'],
    ['Mac-QA/preview/data/popular-cities.json', 34770, 'ad91ea0e6cb52dd11d49d674d5d5f1f8f6966238', '100644'],
    ['Mac-QA/preview/data/population.json', 3761, '146d9709cbd9a6826d5331c74656e3ca6af0cc64', '100644'],
    ['Mac-QA/preview/fonts/manrope-OFL.txt', 4387, 'e271172a9ed0cddc895aabb6509f1c7d880b492d', '100644'],
    ['Mac-QA/preview/fonts/manrope.woff2', 31980, '986531ae6ee9f8a4f146979f6a6e01e8033d0f84', '100644'],
    ['Mac-QA/preview/icons/apple-touch-icon-11-globe-light.png', 34918, 'dae6fc8faeeb1f4e629b767254925d2562a653b9', '100644'],
    ['Mac-QA/preview/icons/apple-touch-icon-11-globe.png', 32484, '595bd737803b17332e4034b71a157e5f3f1f1c49', '100644'],
    ['Mac-QA/preview/icons/apple-touch-icon-11.png', 38429, 'daf87720fc14082f2a539aa0e9b0465153c266cd', '100644'],
    ['Mac-QA/preview/icons/favicon-32-11-globe-light.png', 1924, '16cd478ebf5a5d3cb1b2a9ccc84fb7f124fafb0c', '100644'],
    ['Mac-QA/preview/icons/favicon-32-11-globe.png', 1851, '070632259c3b8908c6735f8b38cdd747cb4b1486', '100644'],
    ['Mac-QA/preview/icons/favicon-32-11.png', 1984, 'c742c4170a39e9c7fc0e321cc35bfce4369c2968', '100644'],
    ['Mac-QA/preview/icons/icon-192-11-globe-light.png', 39127, '58b284639975c55137759e1b6eefaa1dcf958b7c', '100644'],
    ['Mac-QA/preview/icons/icon-192-11-globe.png', 36298, '17322b7fe5733e9a00ef31417dc9fbcd0c3e244c', '100644'],
    ['Mac-QA/preview/icons/icon-192-11.png', 43000, '252bb4c1780abb472b32cadff5df4a93b7ead8e1', '100644'],
    ['Mac-QA/preview/icons/icon-512-11-globe-light.png', 206318, '2efdbac41cb4d9b7021fd15a85a8aa05db66a703', '100644'],
    ['Mac-QA/preview/icons/icon-512-11-globe.png', 189264, '2fbb07dbbf7358c83f95ebfc554d72fd68d9143f', '100644'],
    ['Mac-QA/preview/icons/icon-512-11.png', 255749, '7195ffe5656ea8b9d19788f705995270bd2e5af8', '100644'],
    ['Mac-QA/preview/icons/icon-512-maskable-11-globe-light.png', 171546, '7283ceb42a4695798ccc6d118646dcdd71ea4771', '100644'],
    ['Mac-QA/preview/icons/icon-512-maskable-11-globe.png', 155603, '00f218e4ee36d5098306bf0cf1bff5b5e07a6af5', '100644'],
    ['Mac-QA/preview/icons/icon-512-maskable-11.png', 196278, '98c0d5b1fbe225d8c6fe6379e270f48265373f30', '100644'],
    ['Mac-QA/preview/icons/launch-1125x2436.png', 25550, '815263a54df50b3331899a77e40aac9f336e82b0', '100644'],
    ['Mac-QA/preview/icons/launch-1170x2532.png', 26466, '8ca8bc3bb8a4f0633fb9ddfcb1bad6b43ba511e8', '100644'],
    ['Mac-QA/preview/icons/launch-1179x2556.png', 26385, '39d38834cf7fbcdba20d412b317243acf5ddf1b1', '100644'],
    ['Mac-QA/preview/icons/launch-1206x2622.png', 26847, '891f3716c414ce8c24d3d07b5caffe4c57703e0f', '100644'],
    ['Mac-QA/preview/icons/launch-1242x2208.png', 25012, '731c353bd60273cc1a912a9f531bc5772155f98b', '100644'],
    ['Mac-QA/preview/icons/launch-1242x2688.png', 27518, '923c32772194a17cafb0c09d0b0c636ab0b8592b', '100644'],
    ['Mac-QA/preview/icons/launch-1260x2736.png', 27091, 'fb3a578fa3e8e9326019d34996a636802350fb48', '100644'],
    ['Mac-QA/preview/icons/launch-1284x2778.png', 28013, '23a8eecfb2f784cd6aac1e3ea2c50062ba75d06f', '100644'],
    ['Mac-QA/preview/icons/launch-1290x2796.png', 27888, '7bbeab86e48b2f43e8f7c05ef33644f0d587dc9b', '100644'],
    ['Mac-QA/preview/icons/launch-1320x2868.png', 28241, 'a5e6b99bb178cf7fe702734f951116399e7af4bf', '100644'],
    ['Mac-QA/preview/icons/launch-750x1334.png', 14147, 'd072985c48d0c420d4bf3a57497b02386b6dc8e6', '100644'],
    ['Mac-QA/preview/icons/launch-828x1792.png', 16773, '474cd3bfbd2b2f0e468ccddcb7ff9b6f411b7eaf', '100644'],
    ['Mac-QA/preview/img/earth-day-marble.webp', 1069924, 'bd7ad372f7cf18dfb485a651df6a0ac69016ad32', '100644'],
    ['Mac-QA/preview/img/earth-day.jpg', 1002146, '694999940c5c0bcf4baa7d472a852facfa434402', '100644'],
    ['Mac-QA/preview/img/earth-night-2k.jpg', 158418, '6e7006d8732a17193cf03a4e1731daeee1d67492', '100644'],
    ['Mac-QA/preview/img/earth-night.jpg', 504509, '602a7bed36dac132b880694448f3800e6f3ec228', '100644'],
    ['Mac-QA/preview/img/earth-water.png', 322757, 'ffa7732d94a348709dc1f6901a43b4fadaf77459', '100644'],
    ['Mac-QA/preview/img/fields_ids.json', 2654, 'c2cca979e027be9071aa36480cfae49f7220b73a', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/au.svg', 1230, 'e51e85c216bf49db7464454a03dde758f9a503f1', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/ca.svg', 630, '9ad9162c876ded5b20d9dc5d9f3717b0e1877fa1', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/cl.svg', 521, '1da207f425fb2a134f174368a7ea3dab100eed6c', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/fr.svg', 226, '4fcbaa354f1f44363f28327ff3a4b0bf1dfdf5f8', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/gb.svg', 495, '45f7f2465a58c415a9a6ab347829f01f89b89377', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/gr.svg', 819, 'ca73d063ea23d380a1a59e4a26f424ccd50526ac', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/is.svg', 480, '8f661ebcca2e78bc19cab9cfc01b7a2efbcb2aa3', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/it.svg', 272, 'f0d6e01943b2563ebbf5eb87dfd4c802768f7d97', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/jp.svg', 450, 'b522c0c74e38614281c28fb0e95c34d16438d4f3', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/ke.svg', 1454, 'e1fbfe66f936b09b5639f449513eec59a2654556', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/ma.svg', 244, '11adf01b01dd32821636ceae701d33a9683ca379', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/mx.webp', 1646, '852e5719e0f096c9bde3364e85a9f6de0f9bfaa1', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/no.svg', 307, '42bc649d66b7eddc09f8bf67cdc54b09073a444a', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/pe.svg', 184, 'bf10c658b99a45cc40dcd915cccc3662342d5ddf', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/pt.webp', 4354, 'a05ff13ce47b8a7826d1b1f45d526b93b76b268f', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/ru.svg', 228, '4587ef0fc946fcd127992fd532bab5f7c6fddab9', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/us.svg', 5793, 'a06f37ea885d489868108f3697326ff08944e476', '100644'],
    ['Mac-QA/preview/img/flags-svg/1x1/uy.svg', 1565, 'b83a376ccfdaf6326d200cdf4609f6fedb79e706', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/au.svg', 1237, 'a98df522c316d76918e91a03566739aca71c6ed4', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/ca.svg', 623, 'b30770b959d381156a600669d2ff34d0ecd6cd48', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/cl.svg', 507, '3f4661a292e77f797ae254a4e8c83a866862cd65', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/fr.svg', 236, '9270468e4e9eb2ddb63ce4cb02b45357dc85ba0c', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/gb.svg', 468, '4d41b7e765fc1556b0d285e9841ec8c87b0534bd', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/gr.svg', 826, '29af1228d720cd5001dfbe6c08648cd3b1e1dc2b', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/is.svg', 469, '7b25ef445978535b4b267c79fbb0e0f3511382dc', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/it.svg', 272, '76c110d0149bb75dddf937a22863c4652f14775a', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/jp.svg', 435, '10b140e73fee2312734b7633cf6295a8c910cf26', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/ke.svg', 1346, 'ddb228a018e5fd249986742c7b20b89d683b0780', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/ma.svg', 245, '730d440db48fc05271c608f5f97709d9d9e975a9', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/mx.webp', 1604, '1a21d6b51cf1f096e2bb231e10b62e1225ab610f', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/no.svg', 307, 'ddcbce396f654c2d9fc020f22fdc6345a653dda9', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/pe.svg', 184, 'b27ab58fc7bd1d3970b82a447130357746bc30e2', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/pt.webp', 2948, 'e53fbc9df09f9d511f113e2203e84ce286db2b49', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/ru.svg', 220, 'a3d33c0dd199a5e9311e60f4559bf3d189385789', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/us.svg', 5798, '04d01c7bde48ff29765b33b8a04343bd93e8cd3a', '100644'],
    ['Mac-QA/preview/img/flags-svg/4x3/uy.svg', 1568, 'a43c33dcaf8cb103b2dbcf573ecbda731d3d9e59', '100644'],
    ['Mac-QA/preview/img/fv4/base.webp', 894158, '6adcfeb79fac9af54923cb8c1841ad96e83a9485', '100644'],
    ['Mac-QA/preview/img/fv4/blocks.json', 11716, '4041d6e2b41dadf58e68aa42a20c662eaeab544e', '100644'],
    ['Mac-QA/preview/img/fv4/l2_0.webp', 1281060, 'bb64d009808edd09d565344d745dc48e5c8cb316', '100644'],
    ['Mac-QA/preview/img/fv4/l2_1.webp', 1548572, '2545bb0c1893121e3d95e4986bebeca2a64e2809', '100644'],
    ['Mac-QA/preview/img/fv4/l2_2.webp', 815622, '76d3f0cb18223163fa7f84101ad3e17f63acc8ba', '100644'],
    ['Mac-QA/preview/img/fv4/l2_3.webp', 1263140, 'd1c6f49af32051591972ac76d4f6c0209d778109', '100644'],
    ['Mac-QA/preview/img/fv4/l2_4.webp', 1218868, 'a22c4250451e0461cd02c39f8c800fbbf1097b10', '100644'],
    ['Mac-QA/preview/img/fv4/l2_5.webp', 392702, 'a4b95e9ed460a32d84f65b3b2b997f9834e57a9a', '100644'],
    ['Mac-QA/preview/img/fv4/t_0_0.webp', 281884, 'c5af14ef9d7cbbc5435c84763125013921b008dc', '100644'],
    ['Mac-QA/preview/img/fv4/t_0_1.webp', 56542, '11f864ab3695b33e3e9659f84d84a2bcd68cc592', '100644'],
    ['Mac-QA/preview/img/fv4/t_0_2.webp', 91390, 'ec698cd80b41fba179254db24120befb3abb2c2d', '100644'],
    ['Mac-QA/preview/img/fv4/t_1_0.webp', 656742, '6fcf93589d4605ee1705cf52b23ab6a58c74d96a', '100644'],
    ['Mac-QA/preview/img/fv4/t_1_1.webp', 276456, '130cb00ed96faa0aa2948ec867cb259feb686236', '100644'],
    ['Mac-QA/preview/img/fv4/t_1_2.webp', 234080, '7d257390aee1206a4365591f23b692efb4d36d45', '100644'],
    ['Mac-QA/preview/img/fv4/t_2_0.webp', 279896, '26c110f7551343051382dffb8918050bd73a70f1', '100644'],
    ['Mac-QA/preview/img/fv4/t_2_1.webp', 194370, 'a18c9923e19f2c0c4f9344bdf27a7ac64a42a28d', '100644'],
    ['Mac-QA/preview/img/fv4/t_2_2.webp', 124586, '4610e21e83c5627d024d49787301cc378ec8d7de', '100644'],
    ['Mac-QA/preview/img/fv4/t_3_0.webp', 580010, 'c71c77a74c3665094fc642f1b906e1c39d39b11b', '100644'],
    ['Mac-QA/preview/img/fv4/t_3_1.webp', 373564, '34879183a6260c36c224c35123b4191d12ef52df', '100644'],
    ['Mac-QA/preview/img/fv4/t_3_2.webp', 100444, '0fef2ca6d2ac7d2b4a868e1cfd0c1f0a18e52dce', '100644'],
    ['Mac-QA/preview/img/fv4/t_4_0.webp', 528824, '9d649ab41c39483b8c264ac7c195014389cc1983', '100644'],
    ['Mac-QA/preview/img/fv4/t_4_1.webp', 344968, '1873e35d6398f01dc682cbaa8caa3d7025203c60', '100644'],
    ['Mac-QA/preview/img/fv4/t_4_2.webp', 102092, '589a255b7ffe28aaf14a5a5ff7447da05a4c8629', '100644'],
    ['Mac-QA/preview/img/fv4/t_5_0.webp', 396550, '24b8e68621358d0ca8a6827a64f93896f7eb4d44', '100644'],
    ['Mac-QA/preview/img/fv4/t_5_1.webp', 268274, 'e3b777305a81a50cfc7807b7baae68dbea46e0c6', '100644'],
    ['Mac-QA/preview/img/fv4/t_5_2.webp', 166320, '191730ffd7af89854b70b2b9570ac3b0a043a671', '100644'],
    ['Mac-QA/preview/img/hl6-2048-packed-experiment.webp', 1773862, '69b5d5433f1fb10ed1a625abad3e5ecf81333702', '100644'],
    ['Mac-QA/preview/img/hl6-2048.webp', 1739256, '715c077c48c85d401c33f4ad2dcacba28cf54f00', '100644'],
    ['Mac-QA/preview/img/hl6.webp', 4949456, '75a8883bfe7b96b6461d07d431e612336db7ab36', '100644'],
    ['Mac-QA/preview/img/ice6.webp', 15022, '55c3bd224914021580444a9ee95f00e4e0e49291', '100644'],
    ['Mac-QA/preview/img/pk/alps.webp', 335572, '941403501774f0f45ff529cf6da59e2b48296b7b', '100644'],
    ['Mac-QA/preview/img/pk/andes.webp', 330400, 'adf6907665bf7e928746e07f903c560dc6519821', '100644'],
    ['Mac-QA/preview/img/pk/himalaya.webp', 333756, 'cf05c9402f1bd97339d41eb73e317f6e540bf3a8', '100644'],
    ['Mac-QA/preview/img/prev-day.webp', 14024, '3a99dd3e0f72d99cb2eb5daa529f1e13b60973bc', '100644'],
    ['Mac-QA/preview/img/prev-ddeep-day.webp', 12228, '4022a16830da918f5020474d773805c46e706cfd', '100644'],
    ['Mac-QA/preview/img/prev-ddeep-night.webp', 10266, '8ac0ef66d8496673efc2db6cbae8cd4c130144cc', '100644'],
    ['Mac-QA/preview/img/prev-ddeep-scheme.webp', 10450, '764304ef9538364e64077b90143116f154ee8878', '100644'],
    ['Mac-QA/preview/img/prev-globe.webp', 7006, '0877ad6274afa7f9c46587763600ad732ef766c2', '100644'],
    ['Mac-QA/preview/img/prev-map.webp', 5012, 'ca50eaa6c5fa0524d5dcdbff1844a36a7e3430de', '100644'],
    ['Mac-QA/preview/img/prev-marble-day.webp', 12290, '86729b7f1266d8be36a3cd032904a718ad483a13', '100644'],
    ['Mac-QA/preview/img/prev-marble-night.webp', 10426, '2f95ae95a5eb700eb3a2e48c864ef1660e3bd18e', '100644'],
    ['Mac-QA/preview/img/prev-marble-scheme.webp', 8168, '819d9c8f040b3f6e24e621ffd97ed3f65791784e', '100644'],
    ['Mac-QA/preview/img/prev-night.webp', 9260, '73c54e8890a5037c879e6f636c193d7a5531a972', '100644'],
    ['Mac-QA/preview/img/prev-scheme.webp', 8794, '9115a8e58d380a54ea27525135a1d549a3df84c1', '100644'],
    ['Mac-QA/preview/img/prev-skin-b.webp', 7624, 'f278aa3614e41fb792eb8388564638254a521a56', '100644'],
    ['Mac-QA/preview/img/prev-skin-g.webp', 6772, '8171f93178a93faf2a3f892f1fa1380ca36fa3d2', '100644'],
    ['Mac-QA/preview/index.html', 13979, '770a1343e29910b9cccd14d6cadcacfc19d378ff', '100644'],
    ['Mac-QA/preview/js/app.js', 873019, '8b077273bf7af6315c33926da7a5dfe3c7a9157d', '100644'],
    ['Mac-QA/preview/js/approach385.js', 38932, '0e371e4470106fb7bbb71e8974eea9febc8726d5', '100644'],
    ['Mac-QA/preview/js/approach386.js', 39089, 'a015488c6792c32c2049043c6a6635763b079f41', '100644'],
    ['Mac-QA/preview/js/approach387.js', 39425, '8ed521419ac567b770d3886c577d2e6980ed87ca', '100644'],
    ['Mac-QA/preview/js/bench.js', 12063, 'dceea6d727edf0dc00c56212ffe60c1d46023dfd', '100644'],
    ['Mac-QA/preview/js/boot.js', 6151, 'fa7c1a33766345b53364fd8b9c5c17d5d8d7d8c7', '100644'],
    ['Mac-QA/preview/js/cards.js', 75058, '13c01d03953cf7d2bf7bf97a8800e2f4764689b4', '100644'],
    ['Mac-QA/preview/js/earth.js', 26954, '012b8ad684036323926ee31531ad18d9054eb234', '100644'],
    ['Mac-QA/preview/js/fields-early-m3.js', 18953, '7434e3cbfadcb7931d63492f1356eb05660ea6d4', '100644'],
    ['Mac-QA/preview/js/fields-worker.js', 12019, '11763b106bb5354479f978a967bc98384dda2e36', '100644'],
    ['Mac-QA/preview/js/fields.js', 157569, '09c8325f0d0f3a5e94aeca2298aa474ad8331707', '100644'],
    ['Mac-QA/preview/js/geo.js', 45866, 'bf3a128beca227005c0a2b7b8eba14f71c660d8a', '100644'],
    ['Mac-QA/preview/js/geo10.js', 120959, '5192497cbc9bb382c464c32d47e3418c635274a1', '100644'],
    ['Mac-QA/preview/js/globe.js', 258302, 'a4bb4f6557351e27cd82f3dd740e56ff078af2fd', '100644'],
    ['Mac-QA/preview/js/navicons.js', 16805, 'd0cb7175ba01bb2cb838fa4c4006bba3e1b10910', '100644'],
    ['Mac-QA/preview/js/pass.js', 8198, 'd50abf1ffd14aa253d4ec98d6d7e6c010f711fa2', '100644'],
    ['Mac-QA/preview/js/relief.js', 10508, '8c88729a2241c6cdd062865d0c40d37e187d516c', '100644'],
    ['Mac-QA/preview/js/rings-core.js', 3028, '998c9652af507e5597adaba11ed03256f3456991', '100644'],
    ['Mac-QA/preview/js/rings-worker.js', 579, '40d124f492fa9780ff8b0e69eba90500ff429570', '100644'],
    ['Mac-QA/preview/js/sky400.js', 6211, '76dda625ed7dcddf48f0bf980adcfb135413fe23', '100644'],
    ['Mac-QA/preview/js/sky401.js', 17677, '53d3619d2801d6b809e8d63201489a0be908a0e7', '100644'],
    ['Mac-QA/preview/js/still388.js', 595, '5a1077cfd175c09cdb790dfbb8c9067a36a79e51', '100644'],
    ['Mac-QA/preview/js/still389.js', 748, '160ddd7c42a773881bb9d82f8727d09f19dd23f7', '100644'],
    ['Mac-QA/preview/js/still396.js', 415, '0fa328e98460831ce1d47628c944b624c8d87351', '100644'],
    ['Mac-QA/preview/js/store.js', 91528, '0cec46d121abc5c9a9e47ad17395198524164de3', '100644'],
    ['Mac-QA/preview/js/tabbar.js', 55282, '4017dc3e41a29bb294cc42a11c55fb97a0b18b48', '100644'],
    ['Mac-QA/preview/js/theme.js', 53027, '4626363dd4c1e85d9260adddf0d2a6f474d9bed7', '100644'],
    ['Mac-QA/preview/manifest-globe-light.webmanifest', 669, 'a6e8eca1168ddb6c7b9125208ca7ee069b012d9f', '100644'],
    ['Mac-QA/preview/manifest-globe.webmanifest', 651, '4c83cf3e8ec647f5a9afc7f8ff5c5ffefe75ac0e', '100644'],
    ['Mac-QA/preview/manifest-light.webmanifest', 651, '12be0e66ae523446fdbcd9bf3352287a5d93dfcd', '100644'],
    ['Mac-QA/preview/manifest.webmanifest', 633, '40d3891bfb4cc902e713b35dc2727818edf44c95', '100644'],
    ['Mac-QA/preview/sky401.mjs', 8540, '733e879b9d84cbb1314d4b5802930457dc8b032c', '100644'],
    ['Mac-QA/preview/sw.js', 19101, '0cdc5004aad894f2276eec99b327ca0c5b7d107a', '100644'],
    ['Mac-QA/preview/tests/_browser.py', 1391, '85f1c256783b26f2f4955712d7325d0d3bcb0dd5', '100644'],
    ['Mac-QA/preview/tests/comets401.mjs', 1032, 'e083b9453327031cebc42c257cd259afccb431de', '100644'],
    ['Mac-QA/preview/tests/fields_memory401_browser.py', 9197, 'aa1481d74d6f4320947652927b0ad26109d6ae24', '100644'],
    ['Mac-QA/preview/tests/fields_restore401_browser.py', 1849, 'd09b66a29d546924262c0fb6fa6d02cf43f2ea2f', '100644'],
    ['Mac-QA/preview/tests/fields_startup401_browser.py', 4802, '1bd48a97133322c5852a09ebe7e112681ca5fb58', '100644'],
    ['Mac-QA/preview/tests/fixtures/trips_main.json', 7939, '4d404454f18dc22dc2fb32094b4b7b0a2061db9e', '100644'],
    ['Mac-QA/preview/tests/fixtures/trips_none.json', 837, '62c9f1bdad7ea48bcdd412ec1d23a97f1044fded', '100644'],
    ['Mac-QA/preview/tests/fixtures/trips_one.json', 885, '6d495d65aa69c5c341b2e016320b6d382aadc9a6', '100644'],
    ['Mac-QA/preview/tests/sky401_camera.mjs', 3421, 'ba330385de30da7a500d6e807035c62302f4a265', '100644'],
    ['Mac-QA/preview/tests/still401_handoff.mjs', 6077, '98ad8f277143f989a3919fd6c77fabe613d4b659', '100644'],
    ['Mac-QA/preview/tests/ui_ctxlost.py', 6465, '76c7c047f78a6c4825838efba8db265b058db4ed', '100644'],
    ['Mac-QA/preview/tests/ui_earth_tex.py', 24461, '617ae888be72eb66caa9b3624cb20a4079a02cca', '100644'],
    ['Mac-QA/preview/tests/ui_flicker.py', 14963, 'b382c60a236baa5912cab64d57d01605b63f43d3', '100644'],
    ['Mac-QA/preview/tests/ui_intro.py', 16110, 'cf2a1ce0b17c9be407dc27af5b7ed0d6ed195185', '100644'],
    ['Mac-QA/preview/tests/ui_intro_fast.py', 18178, '2c1e3b81374bdd2f7ce118c34b7325b04d66f38b', '100644'],
    ['Mac-QA/preview/tests/ui_orbit.py', 13567, '7e98dd2ecef39bd71bb2a53c791acad55f82e4ed', '100644'],
    ['Mac-QA/preview/tests/visual401d-baseline.md', 13392, '896e7733152db86d6907563d2c524be598da6407', '100644'],
    ['Mac-QA/preview/tests/visual401d-proposals.md', 9338, '3c3439bfa38914577329a30cb4128bc3ccdfe73b', '100644'],
    ['Mac-QA/preview/tests/visual_handoff_browser.py', 3715, '5ef2da6bbefcdec6ca9d40d1ecbbe35470f57e61', '100644'],
    ['Mac-QA/preview/tests/visual_probe401.py', 6800, '61153f3e428adc13fb64f1e5de0df07ee826fb52', '100644'],
    ['Mac-QA/summarize.py', 5484, 'a5a53f9f4240a04939578a1329d2a2a36d4c7b13', '100644'],
]
PRINT_LOCK = threading.Lock()

def git_hash(path, size):
    if not path.is_file() or path.is_symlink() or path.stat().st_size != size:
        return None
    h = hashlib.sha1(('blob %d\0' % size).encode('ascii'))
    with path.open('rb') as src:
        for chunk in iter(lambda: src.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()

def safe_target(root, rel):
    p = PurePosixPath(rel)
    if p.is_absolute() or '..' in p.parts or not p.parts or p.parts[0] != 'Mac-QA':
        raise ValueError('Unsafe path: ' + rel)
    if root.is_symlink():
        raise ValueError('Download folder is a symlink')
    parent = root
    for part in p.parts[:-1]:
        parent = parent / part
        if parent.is_symlink():
            raise ValueError('Symlink in download directory: ' + str(parent))
        parent.mkdir(exist_ok=True)
    target = parent / p.name
    if target.is_symlink():
        raise ValueError('Destination is a symlink: ' + str(target))
    return target

def progress(message):
    with PRINT_LOCK:
        print(message, flush=True)

def get_file(root, item, base=BASE, attempts=8, timeout=30, sleeper=time.sleep):
    rel, size, expected, mode = item
    dest = safe_target(root, rel)
    part = dest.with_name(dest.name + '.m12k-part')
    if part.is_symlink():
        raise ValueError('Partial file is a symlink: ' + str(part))
    if git_hash(dest, size) == expected:
        if mode == '100755':
            dest.chmod(dest.stat().st_mode | 0o111)
        return 'existing'
    url = base + urllib.parse.quote(rel, safe='/')
    for attempt in range(1, attempts + 1):
        try:
            if part.exists() and part.stat().st_size > size:
                part.unlink()
            if part.exists() and part.stat().st_size == size:
                if git_hash(part, size) != expected:
                    part.unlink()
                else:
                    if dest.exists():
                        # Keep a not-matching local file, rather than silently deleting it.
                        saved = dest.with_name(dest.name + '.previous-' + str(time.time_ns()))
                        dest.rename(saved)
                    part.replace(dest)
                    if mode == '100755':
                        dest.chmod(dest.stat().st_mode | 0o111)
                    return 'downloaded'
            offset = part.stat().st_size if part.exists() else 0
            headers = {'User-Agent': 'TravelLights-M12k-QA/1.0', 'Accept-Encoding': 'identity'}
            if offset:
                headers['Range'] = 'bytes=%d-' % offset
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as response:
                status = response.getcode()
                if status == 206:
                    m = re.fullmatch(r'bytes (\d+)-(\d+)/(\d+)', response.headers.get('Content-Range', ''))
                    if not m or int(m.group(1)) != offset or int(m.group(3)) != size:
                        raise OSError('Unexpected Content-Range')
                    write_mode = 'ab' if offset else 'wb'
                    received = offset
                elif status == 200:
                    # Server ignored Range: restart *only this file*, never the bundle.
                    write_mode = 'wb'
                    received = 0
                else:
                    raise OSError('Unexpected HTTP status %s' % status)
                with part.open(write_mode) as out:
                    while True:
                        try:
                            chunk = response.read(65536)
                        except http.client.IncompleteRead as incomplete:
                            chunk = incomplete.partial
                            if chunk and received + len(chunk) <= size:
                                out.write(chunk)
                            raise
                        if not chunk:
                            break
                        received += len(chunk)
                        if received > size:
                            raise OSError('Response larger than pinned file')
                        out.write(chunk)
            if part.stat().st_size != size:
                raise OSError('Incomplete file: %d / %d bytes' % (part.stat().st_size, size))
            if git_hash(part, size) != expected:
                part.unlink()
                raise OSError('Checksum mismatch')
            if dest.exists():
                dest.rename(dest.with_name(dest.name + '.previous-' + str(time.time_ns())))
            part.replace(dest)
            if mode == '100755':
                dest.chmod(dest.stat().st_mode | 0o111)
            return 'downloaded'
        except (OSError, urllib.error.URLError, TimeoutError, ValueError, http.client.HTTPException) as exc:
            # A complete valid .part is committed on the next attempt; short valid prefixes are retained.
            if isinstance(exc, urllib.error.HTTPError) and exc.code == 416 and part.exists() and git_hash(part, size) != expected:
                part.unlink()
            if attempt == attempts:
                raise RuntimeError('%s after %d attempts: %s' % (rel, attempts, exc)) from exc
            progress('Retry %d/%d: %s (%s)' % (attempt, attempts, rel, exc))
            sleeper(min(15, 2 ** (attempt - 1)))
    raise RuntimeError(rel)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder', type=Path, default=Path.home()/'Downloads'/'Travel-Lights-M12k-Mac-QA')
    parser.add_argument('--workers', type=int, default=3, choices=(1, 2, 3, 4))
    args = parser.parse_args()
    root = args.folder.expanduser().absolute()
    root.mkdir(parents=True, exist_ok=True)
    if root.is_symlink():
        raise SystemExit('Download folder is a symlink')
    total = sum(v[1] for v in FILES)
    progress('Target: %s (%d files, %.1f MB total). Run again after an interruption.' % (root, len(FILES), total/1e6))
    completed = 0
    verified_bytes = 0
    errors = []
    # Start with small files to show progress promptly; large assets later.
    items = sorted(FILES, key=lambda x: x[1])
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures = {pool.submit(get_file, root, entry): entry for entry in items}
        for future in concurrent.futures.as_completed(futures):
            entry = futures[future]
            try:
                result = future.result()
                completed += 1
                verified_bytes += entry[1]
                progress('[%d/%d] %.1f/%.1f MB verified | %s %s' % (completed, len(items), verified_bytes/1e6, total/1e6, result, entry[0]))
            except Exception as exc:
                errors.append(entry[0])
                progress('NOT COMPLETE: %s: %s' % (entry[0], exc))
    if errors:
        progress('Download incomplete (%d files). Run the same command again; verified files will be skipped.' % len(errors))
        return 1
    progress('READY. All %d files verified. Open %s' % (len(items), root/'Mac-QA'/'RUN-M12k-Mac.command'))
    return 0

if __name__ == '__main__':
    sys.exit(main())
