/* The Keepers of Forgotten Things: where things are in the painted rooms.
 *
 *   window.__KeepersSpots.get(story, room) → [{ thing: [x, y, w, h] }, { dir: [x, y] }] or null,
 *
 * in percent of the painting: the things to be seen in it, and the middle of the doors, stairs and paths.
 * Written by tools/keepers-images/spots.js build, from tools/keepers-images/spots/.
 *
 * Plain browser script (UMD), registers window.__KeepersSpots. */
(function (root) {
  'use strict';
  var ALL = {
    practice: {
      front: [{ counter: [44,38,31,10], desk: [7,48,68,50], drawer: [58,69,14,7], stand: [73,51,11,41], bell: [58,33,5,6], w_front_papers: [8,47,65,24], w_front_radiator: [83,49,15,27], w_front_clock: [54,8,12,17], w_front_windows: [77,0,23,47] }, { n: [35,31], w: [6,35] }],
      sorting: [{ table: [12,61,70,39], pigeonholes: [21,29,49,27], sacks: [72,49,19,28], radio: [64,16,9,7], w_sorting_lamp: [41,0,17,31], w_sorting_stair: [10,5,9,70] }, { e: [94,40], u: [14,40] }],
      kitchen: [{ dresser: [28,12,28,71], cupboard_shut: [24,26,5,52], cupboard: [24,26,5,52], kettle: [0,48,10,14], window: [83,3,17,57], w_kitchen_ring: [0,61,12,6], w_kitchen_oven: [0,63,15,37] }, { w: [17,50] }],
      archive: [{ noticeboard: [15,25,11,17], shelves: [28,20,72,62], skylight: [63,0,35,28], w_archive_stairhead: [13,38,15,25], w_archive_umbrellas: [1,45,10,43], w_archive_bulb: [48,8,6,10], w_archive_chest: [9,64,13,19] }, { d: [20,52] }],
      lodge: [{ keys: [1,6,23,38], basket: [0,65,27,27], gusdesk: [27,59,45,36], w_lodge_hatch: [29,16,38,34], w_lodge_door: [72,10,13,77] }, { e: [91,50] }]
    },
    ambry: {
      old_road: [{ w_old_road_old_road: [18,57,60,43], w_old_road_bracken: [60,50,40,40] }, { n: [50,57] }],
      milestone: [{ milestone_rings: [40,39,20,47], w_milestone_ditch: [72,60,28,40], w_milestone_tussock: [30,73,22,22] }, { n: [28,38] }],
      birch_wood: [{ birches: [5,0,93,80], w_birch_wood_toadstools: [2,73,17,22] }, { n: [63,47] }],
      ferry_landing: [{ ferry_bell: [56,10,7,23], ferry: [21,30,12,7], w_ferry_landing_water_butt: [79,46,20,41], w_ferry_landing_landing: [13,50,67,50] }, { n: [27,33] }],
      reed_path: [{ stones: [23,27,52,52], w_reed_path_reeds: [0,5,30,75], w_reed_path_bank: [0,78,100,22] }, { n: [50,15] }],
      gate: [{ west_stone: [10,7,23,62], east_stone: [65,7,23,62], iron_gate: [30,21,36,51], w_gate_moss: [19,8,10,25], w_gate_turf: [0,72,100,28] }, { n: [49,48], se: [88,90] }],
      gate_lane: [{ w_gate_lane_lane_lamps: [79,2,18,88], w_gate_lane_lit_windows: [29,31,8,27] }, { n: [63,58], sw: [8,70] }],
      square: [{ well: [32,31,22,43], crank: [50,53,5,7], bucket: [42,54,5,8], tower_clock_far: [47,0,17,62], w_square_well_roof: [32,31,22,16], w_square_well_coping: [35,60,18,6], w_square_cellar_door: [40,75,9,16], w_square_square_bench: [53,63,11,10], w_square_noticeboard: [86,49,12,15] }, { n: [56,53], e: [85,52], w: [17,58], ne: [70,50], nw: [30,50], d: [44,83] }],
      wish_cellar: [{ wish_jars: [18,13,60,60], w_wish_cellar_counting_table: [29,60,37,35] }, { u: [90,20] }],
      town_hall: [{ plaques: [30,35,42,30], w_town_hall_office_door: [76,35,9,43], w_town_hall_knot_ceiling: [10,0,80,30], w_town_hall_round_windows: [0,22,27,35], w_town_hall_staircase: [84,15,16,85], w_town_hall_hall_bench: [22,53,13,22] }, { w: [16,50], n: [50,55], e: [80,55], u: [90,40] }],
      council_room: [{ vote_slate: [86,24,6,15], w_council_room_council_door: [95,14,5,44], w_council_room_rolled_map: [15,19,6,20], w_council_room_horseshoe_table: [11,49,77,40], w_council_room_carved_chairs: [1,38,97,55], w_council_room_raindrop_chair: [48,42,7,11] }, {  }],
      mayor_office: [{ promise_ledger: [26,3,62,52], w_mayor_office_mayor_desk: [25,57,60,38], w_mayor_office_office_window: [10,2,12,52], w_mayor_office_mayor_chair: [44,42,21,18] }, { w: [5,50] }],
      guest_rooms: [{ beds: [10,45,24,45], w_guest_rooms_washstand: [80,28,20,67], w_guest_rooms_round_window: [27,17,23,30], w_guest_rooms_middle_door: [57,14,21,63], w_guest_rooms_stairs_door: [0,10,10,85], w_guest_rooms_eaves: [0,0,40,40] }, { d: [5,50] }],
      two_door: [{ w_two_door_front_doors: [10,48,24,34], w_two_door_ida_sign: [10,37,8,8], w_two_door_margit_sign: [26,39,9,8], w_two_door_doorsteps: [9,80,27,8] }, { e: [75,75], nw: [13,65], sw: [29,65] }],
      glove_shop: [{ glove_wall: [27,19,44,44], glove_ledger: [0,59,16,9], coat_stand_g: [80,15,11,80], cord_glove: [48,6,4,13], w_glove_shop_pot_stove: [71,24,9,54], w_glove_shop_customer_chair: [58,52,14,25] }, { se: [96,50], u: [48,4] }],
      earring_shop: [{ earring_boards: [20,20,55,36], coat_stand_e: [76,20,11,43], cord_earring: [47,9,4,10], w_earring_shop_counter: [61,58,39,42], w_earring_shop_hanger: [79,28,6,6] }, { ne: [96,45], u: [49,7] }],
      attic: [{ trunk: [41,49,20,19], w_attic_swept_path: [12,64,36,20], w_attic_ridge_beam: [47,0,6,33], w_attic_floor_hatches: [0,80,23,16], w_attic_rocking_horse: [77,36,19,27], w_attic_skylight: [64,2,13,17] }, { sw: [11,87] }],
      book_row: [{ w_book_row_bay_windows: [4,18,33,52], w_book_row_sale_cart: [64,48,11,12] }, { n: [59,47], w: [15,45] }],
      bookbarn: [{ found_things: [12,52,54,48], blackboard: [89,23,9,30], w_bookbarn_barn_door: [87,0,13,100], w_bookbarn_book_towers: [26,10,14,55], w_bookbarn_loft_ladder: [75,2,11,58], w_bookbarn_reading_chair: [3,41,23,36] }, { u: [80,30] }],
      bookbarn_loft: [{ loft_desk: [27,43,38,35], w_bookbarn_loft_cot: [68,44,31,49], w_bookbarn_loft_kept_books: [33,15,37,14] }, { d: [12,80] }],
      tea_room: [{ teapot: [69,34,10,10], w_tea_room_odd_chairs: [10,48,68,52], w_tea_room_sign: [26,9,50,13], w_tea_room_counter: [14,42,66,28], w_tea_room_cake_case: [15,27,21,16], w_tea_room_window_seat: [83,44,17,31] }, { w: [6,40] }],
      map_room: [{ maps: [14,0,86,55], light_table: [25,51,55,49], w_map_room_plan_chest: [0,50,25,50], w_map_room_loupe_stand: [58,38,24,34] }, { e: [94,50] }],
      thimble_lane: [{ w_thimble_lane_button_window: [2,22,30,61] }, { ne: [68,50], w: [37,58] }],
      button_shop: [{ coat_rail: [0,14,31,70], button_jars: [31,22,44,43], w_button_shop_rail_jacket: [23,26,8,47], w_button_shop_sewing_machine: [66,50,24,46] }, {  }],
      key_hall: [{ keys_wall: [0,2,100,68], found_case: [9,23,12,11], puzzle_box: [43,61,15,11], w_key_hall_hall_door: [46,24,14,34], w_key_hall_fireplace: [0,32,27,46], w_key_hall_pell_table: [21,58,58,42] }, { n: [53,42] }],
      bandstand: [{ chimes: [38,34,24,17], w_bandstand_peaked_roof: [25,7,50,28], w_bandstand_band_rail: [27,57,46,13] }, { nw: [13,58], e: [88,72] }],
      parlor: [{ village_puzzle: [30,57,47,31], w_parlor_sky_puzzle: [0,51,21,13], w_parlor_cat_puzzle: [16,27,14,14], w_parlor_harbor_puzzle: [0,67,27,31], w_parlor_big_table: [29,55,49,45], w_parlor_parlor_lamp: [48,22,15,38], w_parlor_sofa: [68,34,32,30], w_parlor_coal_fire: [2,31,12,20] }, { n: [67,30] }],
      weather_steps: [{ chalk_marks: [10,77,56,18], w_weather_steps_stone_steps: [4,48,69,52], w_weather_steps_poplars: [67,0,33,38] }, { w: [12,25], n: [43,30] }],
      millrace: [{ sluice_wheel: [15,49,11,19], w_millrace_mill_wheel: [25,22,22,41] }, { n: [58,48], e: [83,52] }],
      footbridge: [{ old_balloon: [60,62,5,14], w_footbridge_bridge_rail: [0,56,92,24], w_footbridge_planks: [0,83,100,17] }, { w: [4,88] }],
      weir: [{ weir_bars: [72,41,28,14], bottle_racks: [36,38,64,62], cork_stone: [13,59,15,21], clamped_bottle: [21,60,6,10], demo_bottle: [21,60,6,10], w_weir_hut: [13,10,25,53], w_weir_bank: [11,55,45,45] }, { w: [6,50] }],
      lamp_lane: [{ lampposts: [12,15,72,73], w_lamp_lane_ladder_rests: [15,64,5,8] }, { n: [51,40], e: [96,60], w: [3,35] }]
    },
    linden: {
      platform: [{ w_platform_baggage_cart: [62,57,15,17], w_platform_broken_pane: [51,3,7,6], w_platform_platform_bench: [80,61,20,24] }, { n: [47,50] }],
      concourse: [{ lockers: [0,33,25,54], dep_board: [35,28,24,12], w_concourse_station_clock: [39,2,17,25], w_concourse_big_doors: [86,20,14,62], w_concourse_ticket_window: [34,40,26,32], w_concourse_news_kiosk: [65,38,17,40], w_concourse_posters: [72,45,9,21] }, { e: [93,50] }],
      station_square: [{ w_station_square_tall_lamp: [44,18,6,47], w_station_square_station_doors: [5,30,15,28], w_station_square_horse_trough: [19,72,60,22], w_station_square_pillar_box: [79,57,10,37] }, { w: [12,45], ne: [63,48] }],
      mill_street: [{ linden_tree: [0,0,30,68], w_mill_street_lowest_branch: [12,36,14,10], w_mill_street_little_yard: [0,62,40,25], w_mill_street_shutters: [40,25,8,36], w_mill_street_door_lantern: [82,13,13,22], w_mill_street_fanlight: [84,37,9,9] }, { ne: [68,57] }],
      airfield: [{ mail_plane: [23,43,54,30], w_airfield_blue_lamps: [2,26,19,54], w_airfield_tarpaulin: [33,50,13,20], w_airfield_windsock: [68,8,15,17], w_airfield_fuel_drums: [63,59,13,10] }, { e: [94,62] }],
      field_hut: [{ word_lock: [75,43,6,8], w_field_hut_stove: [23,6,15,82], w_field_hut_chair: [44,50,17,37], w_field_hut_hut_window: [68,15,17,40], w_field_hut_newspaper: [50,39,5,7], w_field_hut_wall_calendar: [53,14,12,31] }, { w: [5,50], e: [92,55] }],
      field_stop: [{ punch: [12,56,5,9], w_field_stop_tin_shelter: [0,2,38,85], w_field_stop_route_board: [81,29,15,6], w_field_stop_timetable: [15,30,9,24] }, { w: [4,55], in: [74,55] }],
      tram: [{ w_tram_benches: [0,55,28,45], w_tram_frost_windows: [0,8,27,48], w_tram_tram_stove: [41,64,9,14], w_tram_driving_seat: [37,41,15,37] }, { n: [56,35], out: [72,55] }],
      linden_square: [{ stump: [17,55,36,25], w_linden_square_tree_rings: [26,55,14,6], w_linden_square_studio_card: [91,42,9,26], w_linden_square_square_lamps: [84,24,6,18] }, { n: [47,57], e: [76,55], nw: [25,15], w: [7,55], ne: [95,55], in: [63,60] }],
      cafe_orion: [{ corner_table: [60,58,11,19], orion_clock: [57,12,19,31], w_cafe_orion_zinc_counter: [74,62,26,38], w_cafe_orion_samovar: [80,25,11,37], w_cafe_orion_newspaper_rack: [1,25,12,37], w_cafe_orion_cafe_door: [26,30,18,30] }, {  }],
      bookshop: [{ chess_board: [68,57,12,6], black_king: [75,54,4,6], w_bookshop_shelves: [0,0,24,62], w_bookshop_book_towers: [23,35,8,58], w_bookshop_shop_stove: [36,40,12,40], w_bookshop_window_table: [65,60,18,35], w_bookshop_till: [1,43,14,19], w_bookshop_shop_door: [90,3,10,95] }, { e: [95,50] }],
      back_alley: [{ chalk_ring: [81,42,7,19], w_back_alley_coal_chutes: [25,50,5,13], w_back_alley_staff_door: [75,10,15,80], w_back_alley_dustbins: [0,52,21,40] }, { n: [43,53], e: [82,55] }],
      bath_steam: [{ w_bath_steam_steam_benches: [18,50,30,42], w_bath_steam_hot_stones: [77,43,22,14], w_bath_steam_steam_door: [3,10,15,82] }, { n: [57,38], w: [10,50] }],
      bath_hall: [{ laundry_coat: [63,32,7,28], w_bath_hall_pegs: [0,8,22,67], w_bath_hall_pine_benches: [23,59,48,33], w_bath_hall_frosted_window: [33,18,24,32], w_bath_hall_street_door: [71,23,11,44], w_bath_hall_attendant_hatch: [22,26,7,22] }, { ne: [76,48] }],
      market: [{ w_market_stalls: [19,44,46,38], w_market_market_brazier: [19,74,12,15], w_market_archway: [66,43,11,27] }, { e: [93,64], ne: [72,58], in: [82,60] }],
      cathedral: [{ candles: [66,66,19,24], w_cathedral_hanging_lamps: [29,0,19,50], w_cathedral_pews: [25,67,50,26], w_cathedral_side_door: [15,55,7,15], w_cathedral_stained_glass: [20,15,15,30], w_cathedral_saint: [84,13,12,39] }, { n: [18,63] }],
      studio: [{ photo_wall: [84,8,16,72], w_studio_backdrop: [30,14,39,61], w_studio_big_camera: [48,40,21,25], w_studio_tripod: [46,62,18,35], w_studio_passport_portraits: [19,10,10,50], w_studio_studio_ladder: [74,5,12,70], w_studio_photofloods: [23,35,12,47] }, { u: [79,12] }],
      darkroom: [{ cables: [88,30,12,30], light_table: [76,53,24,22], w_darkroom_safelight: [25,26,9,8], w_darkroom_chemical_trays: [7,45,31,18], w_darkroom_enlarger: [45,10,11,40], w_darkroom_drying_line: [62,4,36,26], w_darkroom_dust_sheet: [63,40,17,25], w_darkroom_darkroom_ladder: [0,68,20,32] }, { d: [10,85] }],
      castle_park: [{ owl: [47,35,10,22], w_castle_park_plinth: [47,56,11,12], w_castle_park_limes: [20,8,20,67], w_castle_park_warning_board: [25,66,11,16], w_castle_park_snowman: [13,62,12,26] }, { ne: [82,25] }],
      observatory: [{ crank_w: [3,42,13,25], crank_e: [91,45,9,20], w_observatory_brass_pier: [37,59,23,31], w_observatory_iron_stair: [74,5,17,80], w_observatory_dome_ring: [5,10,90,18], w_observatory_star_chart: [34,32,24,30] }, { u: [84,20] }],
      dome: [{ atlas: [77,87,15,10], w_dome_slit: [52,0,18,50], w_dome_great_telescope: [13,17,53,65], w_dome_dome_stair: [0,65,17,35] }, { d: [8,85] }]
    },
    deadair: {
      script: [{ typewriter: [27,45,12,15], rednote: [32,44,7,7], tube_script: [46,31,6,10], stacks: [79,5,21,57], w_script_tall_window: [3,5,14,53], w_script_radiator: [4,53,11,27], w_script_swivel_chair: [24,58,20,34], w_script_office_door: [61,19,12,44] }, { n: [67,42] }],
      hall: [{ signs: [35,31,11,6], photos: [93,5,7,50], halldesk: [54,55,29,30], w_hall_hall_clock: [55,22,8,13], w_hall_coat_rack: [79,33,7,54], w_hall_fire_door: [0,15,10,78], w_hall_iron_stair: [69,12,12,40] }, { n: [41,52], ne: [56,50], e: [88,47], w: [25,50], u: [75,30], d: [5,55] }],
      studio: [{ mic1: [36,38,5,42], mic2: [52,38,6,41], sidetable: [25,58,6,17], screen: [0,19,6,51], chimes: [13,32,5,31], studiodoor: [91,23,9,54], studiowin: [63,27,26,23], w_studio_floor_cable: [35,70,55,12], w_studio_studio_clock: [78,1,9,20] }, { e: [95,50] }],
      booth: [{ console: [0,48,50,52], fxtable: [45,32,37,43], announcer: [82,34,5,18], w_booth_studio_window: [0,8,38,40], w_booth_booth_clock: [18,0,11,17] }, { e: [95,50] }],
      taperoom: [{ cutter: [70,40,30,35], transcription: [56,45,20,40], tapes: [14,28,16,62], discshelves: [28,9,42,53] }, { w: [6,50] }],
      green: [{ couch: [0,46,36,46], hotplate: [66,37,10,7], knitting: [6,54,13,21], mirror: [36,13,26,30], greenwin: [85,0,15,50] }, { w: [12,40] }],
      library: [{ cubby: [86,20,13,50], libshelves: [0,10,73,52], listening: [40,61,14,9], w_library_library_door: [75,24,11,62], w_library_long_table: [23,63,56,37], w_library_rolling_ladder: [10,18,12,66] }, { e: [80,52] }],
      stair: [{ patchbay: [42,19,18,18], roofdoor: [77,3,16,44], w_stair_iron_stair: [10,23,86,77], w_stair_handrail: [35,22,43,70], w_stair_fire_bucket: [36,41,7,16], w_stair_caged_bulb: [52,0,7,15] }, { u: [85,25] }],
      roof: [{ tower: [48,2,14,65], drift: [13,68,65,12], parapet: [13,63,65,7], view: [65,5,30,35], w_roof_stair_door: [0,25,12,73], w_roof_chimney_stack: [24,31,6,33], w_roof_water_tank: [10,14,13,50], w_roof_skylight: [12,73,20,12] }, { d: [6,65], e: [89,60] }],
      shed: [{ transmitter: [25,13,59,65], w_shed_locker: [88,15,11,82] }, { w: [15,50] }],
      corridor: [{ housephone: [26,44,6,14], tube_hotel: [26,33,5,9], elevator: [3,13,19,87], w_corridor_writing_desk: [36,50,12,28], w_corridor_sconces: [85,16,5,19], w_corridor_numbered_doors: [51,20,5,38], w_corridor_floor_indicator: [6,1,15,17], w_corridor_half_moon_table: [79,55,12,35], w_corridor_corridor_fire_door: [72,35,5,18] }, { e: [95,50], u: [75,44] }],
      suite: [{ walnut: [43,40,19,28], barcart: [62,43,15,27], pruittdesk: [74,48,26,52], w_suite_deep_armchair: [26,44,24,33], w_suite_suite_window: [35,3,40,42], w_suite_electric_fire: [7,38,19,40] }, { w: [4,45] }]
    },
    beacon: {
      landing: [{ crane: [58,27,14,34], steps: [34,61,16,25], launch: [79,58,21,25], w_landing_stage: [35,57,41,10], w_landing_mooring_lines: [68,62,12,8], w_landing_bollard: [52,50,7,11], w_landing_lifebuoy: [66,45,7,12], w_landing_weed: [44,67,30,14] }, { n: [41,38], w: [20,58] }],
      boathouse: [{ nets: [0,20,35,58], oars: [9,7,68,11], w_boathouse_boat_winch: [37,66,44,30], w_boathouse_doors: [32,20,34,50] }, { e: [88,55] }],
      yard: [{ tank: [53,48,11,22], coalhouse: [63,38,20,32], flagstaff: [80,7,4,63], w_yard_fog_signal: [5,17,19,17], w_yard_bench: [6,70,18,13], w_yard_kitchen_door: [23,49,5,22], w_yard_tower_door: [41,47,8,21], w_yard_yard_wall: [0,78,100,22] }, { n: [45,58], w: [25,60], e: [90,62] }],
      ledges: [{ stanchions: [42,42,14,25], crab: [59,37,30,26], gully: [5,28,30,72], thrift: [33,55,22,14], w_ledges_gully_lip: [29,38,14,40] }, { w: [12,29], d: [22,65] }],
      cave: [{ shelf: [25,31,35,8], cases: [30,19,23,14], w_cave_cave_weed: [0,8,22,75] }, { u: [88,30] }],
      kitchen: [{ range: [0,48,19,52], table: [38,20,18,49], slate: [87,20,5,19], oilskin: [14,8,9,42], w_kitchen_windsor_chair: [19,48,13,32], w_kitchen_yard_door: [93,5,7,88], w_kitchen_wireless_door: [56,22,9,47], w_kitchen_kitchen_window: [73,8,16,35] }, { n: [61,45], w: [29,45], e: [96,50] }],
      wireless: [{ wset: [36,33,30,23], morsekey: [66,51,10,6], notices: [29,6,45,25], w_wireless_passage: [83,10,15,65], w_wireless_deal_table: [18,55,61,44], w_wireless_aerial_lead_in: [56,1,24,32], w_wireless_cupboard: [0,5,18,95] }, { e: [89,40] }],
      engine: [{ engine: [24,40,52,44], declever: [60,43,5,7], receivers: [32,13,34,37], hatch: [90,67,6,15], w_engine_spares_chest: [4,64,16,20], airvalve: [22,28,5,7], w_engine_air_main: [37,12,63,6], w_engine_compressors: [25,32,29,16] }, { e: [84,45] }],
      stair: [{ tanks: [45,22,32,47], stairs: [84,2,16,73], hooks: [19,29,6,8], w_stair_stair_door: [11,33,6,25], w_stair_fire_bucket: [32,36,9,24], w_stair_drip_tray: [53,71,30,10], w_stair_doormat: [6,80,20,8], w_stair_stair_passage: [0,8,26,82] }, { w: [12,45], u: [90,40] }],
      bunkroom: [{ stairs: [80,2,20,85], bunks: [30,18,54,47], rookbag: [0,63,26,37], w_bunkroom_bracket_lamp: [18,13,8,18], w_bunkroom_round_window: [0,26,13,25], w_bunkroom_drawers: [31,65,52,12] }, { u: [87,15], d: [88,82] }],
      watchroom: [{ stairs: [87,0,13,40], clockwork: [32,22,35,56], tube: [47,73,6,15], desk: [0,56,25,44], barometer: [3,9,12,20], visitors: [9,57,13,6], w_watchroom_reading_lamp: [3,36,10,24], w_watchroom_folding_cot: [78,55,21,28], w_watchroom_store_cupboard: [75,16,13,58] }, { u: [94,12], d: [91,35] }],
      lantern: [{ lens: [37,0,30,78], burner: [52,30,8,20], sea: [84,38,16,10], w_lantern_storm_panes: [0,10,35,50], w_lantern_mercury_bath: [33,68,36,12], w_lantern_lantern_stairhead: [0,60,25,40], w_lantern_dome: [5,0,90,12] }, { d: [10,85] }],
      gallery: [{ aerial: [62,25,15,40], telescope: [27,31,17,51], sea: [0,28,60,32], w_gallery_rail: [0,25,63,70], w_gallery_gallery_door_out: [77,23,8,58] }, { in: [88,60] }]
    },
    numbers: {
      jetty: [{ sula: [79,61,18,17], sea: [55,65,45,35], w_jetty_ladder: [68,50,6,27], w_jetty_stones: [17,58,62,42], w_jetty_net_store: [0,32,29,32] }, { n: [52,45] }],
      village: [{ nets: [57,40,20,32], step: [81,76,10,7], w_village_houses: [0,20,38,58], w_village_windows: [5,49,8,15], w_village_roofs: [0,27,40,23], w_village_chimneys: [3,19,9,13], w_village_barrel: [85,65,7,14], w_village_peat_stack: [91,54,9,30], w_village_blue_door: [82,45,8,33] }, { e: [86,60], n: [46,40], nw: [22,30], ne: [70,30] }],
      halvard: [{ drawings: [20,8,52,44], hstove: [82,56,13,40], hwireless: [79,13,12,21], hnets: [62,22,21,55], w_halvard_table: [24,56,35,32], w_halvard_door: [4,10,13,85], w_halvard_window: [33,23,22,30], w_halvard_sea_chest: [31,69,21,17] }, { w: [11,55], out: [11,55] }],
      light: [{ weatherhouse: [86,38,8,13], photos: [19,18,21,20], w_light_rocking_chair: [16,44,20,36], w_light_barometer: [43,14,8,28], w_light_window: [90,8,10,42], w_light_stair: [66,3,17,72], w_light_sink: [76,55,24,25], w_light_gramophone: [34,34,12,17] }, { ne: [55,45], u: [72,15] }],
      lantern: [{ lamp: [77,0,23,75], view: [18,10,60,45], dchair: [48,50,13,33], w_lantern_chart: [3,12,14,36], w_lantern_stair: [0,52,28,48] }, { d: [12,80] }],
      cottage: [{ desk: [40,49,30,30], drawer: [61,53,9,6], chess: [51,47,10,6], bunk: [0,53,21,47], cstove: [74,5,12,57], w_cottage_table: [69,59,31,41], w_cottage_window: [49,19,15,26], w_cottage_wall_clock: [70,16,8,13] }, { n: [19,45] }],
      mast: [{ themast: [26,0,34,70], wires: [11,10,15,60], bunkerdoor: [66,55,9,20], hatch: [68,84,18,10], w_mast_hump: [36,46,48,32], w_mast_ladder: [26,0,8,60] }, { d: [76,89], in: [70,65], e: [92,58] }],
      bunker: [{ transmitter: [9,9,30,61], deck: [49,30,15,25], receiver: [64,46,15,12], headphones: [55,51,6,8], hdesk: [45,56,44,30], hclock: [52,14,10,15], grille: [21,78,15,12], w_bunker_stair: [84,12,16,60], w_bunker_swivel_chair: [60,57,14,35] }, { u: [88,40], out: [88,40], d: [8,85] }],
      engine: [{ generator: [30,24,34,48], panel: [59,28,13,23], tunnel: [23,50,6,11], tanks: [0,22,22,52], w_engine_workbench: [65,50,28,28], w_engine_bed: [30,60,37,22], w_engine_sight_glasses: [6,38,13,36], w_engine_steps: [86,15,14,70] }, { u: [93,40] }],
      bog: [{ cutting: [20,55,23,23], w_bog_stacks: [66,58,12,16], w_bog_bog_cotton: [4,80,18,12], w_bog_heather: [75,72,25,25], w_bog_stones: [38,38,22,62], w_bog_pools: [70,51,24,14] }, { w: [12,22], n: [55,22], e: [91,28] }],
      dome: [{ console: [21,42,34,36], board: [66,40,20,30], mainswitch: [0,46,11,24], w_dome_heater: [57,61,9,16], w_dome_storm_charts: [19,29,48,17], w_dome_cable: [5,75,46,25] }, { e: [93,55] }],
      weather: [{ coat: [79,14,10,50], boots: [81,67,10,26], estove: [69,3,11,76], edesk: [18,51,46,28], forms: [22,41,12,13], etransmitter: [40,36,16,17], barograph: [56,38,13,13], w_weather_camp_bed: [0,62,30,38], w_weather_window: [0,8,16,47], w_weather_door: [95,5,5,85] }, { e: [97,50] }],
      harbor: [{ sea: [40,30,60,25], bar: [70,30,30,6], drowned: [45,47,45,36], hut: [9,7,28,35], w_harbor_harbor_wall: [29,35,37,17], w_harbor_wreck: [0,52,27,25] }, { w: [3,28] }],
      chapel: [{ sea: [82,40,12,15], altar: [69,58,26,25], chair: [61,57,13,33], ewindow: [80,8,16,48] }, { w: [8,48] }]
    },
    likeness: {
      cloakroom: [{ mirror: [39,8,24,48], pegs: [0,5,36,76], bench: [35,63,33,14], counter: [84,62,16,38], w_cloakroom_doormat: [67,80,18,14] }, { e: [78,50] }],
      vestibule: [{ desk: [20,60,24,20], gazettes: [36,57,8,6], w_vestibule_notice: [31,43,7,18], w_vestibule_stair: [76,45,11,33], w_vestibule_lamp: [24,46,6,14], w_vestibule_hatstand: [15,29,9,50] }, { w: [5,50], e: [96,50], n: [52,45], d: [82,62] }],
      office: [{ safe: [74,32,10,32], wastebasket: [91,59,6,13], patents: [27,2,53,34], telephone: [91,23,7,23], w_office_clock: [46,25,5,10], w_office_blotter: [31,53,24,6], w_office_desk: [12,52,60,38] }, { w: [18,40] }],
      steps: [{ w_steps_ribbon: [28,54,30,6] }, { n: [47,50] }],
      nave: [{ plinth: [29,60,38,25], lift: [89,38,8,30], sawdust: [0,72,100,28], sheets: [0,36,33,28], w_nave_great_clock: [44,24,9,16], w_nave_ropes: [20,66,58,20] }, { n: [47,52], w: [10,40], e: [84,40], u: [93,52] }],
      booth: [{ scraps: [18,76,38,21], workbench: [59,56,41,42], celesta: [11,47,17,38], automata: [69,25,25,13], w_booth_sign: [9,9,88,9] }, { w: [6,50] }],
      tea: [{ cart: [54,38,24,42], palms: [0,32,38,36], w_tea_awning: [0,6,48,28] }, { e: [89,45] }],
      motion: [{ velocipede: [25,4,56,29], omnibus: [1,28,26,50], w_motion_nest: [32,70,34,18], w_motion_bell: [26,32,11,38] }, { n: [62,55], e: [94,50] }],
      wonders: [{ organ: [73,2,24,70], telescope: [40,25,28,52], engine: [20,27,20,45], w_wonders_moss: [80,17,15,6], w_wonders_bellows: [74,58,19,12] }, { w: [8,45] }],
      gallery: [{ railing: [27,30,38,70], w_gallery_gutter: [55,40,12,60], w_gallery_panes: [70,0,30,85] }, {  }],
      boiler: [{ valves: [15,1,70,42], hatch: [2,47,12,28], w_boiler_gauges: [30,26,29,13] }, { u: [92,55], w: [8,60] }],
      strongroom: [{ crates: [0,15,18,80], pedestal: [39,30,17,68], w_strongroom_rack: [31,15,36,15] }, { e: [93,64] }]
    }
  };
  var api = { get: function (story, room) { return ALL[story] && ALL[story][room] || null; }, all: ALL };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.__KeepersSpots = api;
})(typeof window !== 'undefined' ? window : null);
