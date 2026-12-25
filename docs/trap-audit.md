# 主線機關診斷｜V3.6

執行 `npm run audit:traps` 重現。以下僅包含主線 50 關，80 種共 214 個實例。每種走法在每關從出生開始，遇到首次死亡或通關即停止。通關路線來自 scripts/campaign-routes.json；右移與固定跳躍各限 600 幀，固定跳躍每 36 幀按住前 15 幀。

前三個測試欄為各走法曾出現 triggered 的實例數，接觸欄是三種走法任一幀玩家碰撞框曾與機關矩形重疊的實例數。不同走法會重複碰到相同機關，不可直接相加。沒有碰撞不等於機關故障，例如投射物與遠端機關不必直接觸碰。數據不代表真人死亡率。

優先人工走查：fake_solid、predictive_turret、spring_launch_trap、safe_looking_trap、memory_corpse_trap、trap_crate、magnet_coin、ice_friction、sticky_mud、fake_exit、multi_fake_exit。

| 類型 | 配置 | 通關 | 右移 | 固定跳躍 | 接觸 |
|---|---:|---:|---:|---:|---:|
| disappear_floor | 2 | 1 | 2 | 0 | 2 |
| crumble_floor | 11 | 7 | 2 | 0 | 0 |
| flip_platform | 2 | 2 | 0 | 1 | 0 |
| flee_platform | 4 | 4 | 2 | 2 | 0 |
| extend_wall | 2 | 1 | 0 | 0 | 1 |
| closing_walls | 2 | 2 | 1 | 1 | 0 |
| invisible_platform | 4 | 3 | 0 | 1 | 0 |
| betray_floor | 3 | 1 | 2 | 2 | 0 |
| rotating_section | 2 | 2 | 1 | 1 | 0 |
| drop_ceiling | 2 | 2 | 1 | 1 | 0 |
| fake_solid | 1 | 0 | 0 | 0 | 0 |
| elevator_trap | 1 | 1 | 0 | 1 | 0 |
| offscreen_shift | 1 | 1 | 1 | 1 | 0 |
| launch_floor | 2 | 1 | 0 | 0 | 0 |
| conveyor_betray | 1 | 0 | 1 | 0 | 0 |
| hidden_spike | 22 | 17 | 2 | 2 | 5 |
| homing_spike | 2 | 1 | 1 | 1 | 1 |
| offscreen_missile | 8 | 8 | 3 | 7 | 1 |
| predictive_turret | 2 | 0 | 0 | 0 | 0 |
| zombie_trap | 1 | 0 | 0 | 0 | 1 |
| chain_spike | 5 | 2 | 3 | 1 | 3 |
| falling_spike | 23 | 23 | 4 | 12 | 10 |
| sawblade_track | 5 | 1 | 1 | 1 | 2 |
| laser_beam | 5 | 0 | 0 | 0 | 5 |
| spring_launch_trap | 1 | 0 | 0 | 0 | 0 |
| bouncing_orb | 1 | 1 | 1 | 1 | 1 |
| rising_hazard | 1 | 1 | 1 | 1 | 1 |
| jump_triggered_spike | 4 | 3 | 0 | 2 | 4 |
| weaponized_trap | 1 | 1 | 1 | 1 | 1 |
| proximity_seeker | 2 | 1 | 0 | 1 | 0 |
| tracking_laser | 1 | 1 | 0 | 0 | 0 |
| radar_spike_zone | 2 | 2 | 1 | 2 | 2 |
| mimic_cloud | 1 | 1 | 0 | 1 | 0 |
| lying_sign | 5 | 0 | 0 | 0 | 5 |
| fake_spike | 3 | 0 | 0 | 0 | 1 |
| safe_looking_trap | 1 | 0 | 0 | 0 | 0 |
| patience_gate | 2 | 2 | 0 | 0 | 2 |
| reverse_progress | 1 | 0 | 0 | 0 | 1 |
| bait_switch | 1 | 1 | 0 | 0 | 1 |
| pattern_breaker | 1 | 1 | 0 | 0 | 1 |
| fake_checkpoint | 1 | 1 | 0 | 1 | 1 |
| decoy_danger | 2 | 2 | 2 | 2 | 2 |
| secret_wall | 2 | 0 | 0 | 0 | 2 |
| fake_countdown | 3 | 3 | 3 | 3 | 1 |
| memory_corpse_trap | 1 | 0 | 0 | 0 | 0 |
| rebel_sign | 2 | 2 | 2 | 2 | 2 |
| attack_coin | 3 | 2 | 0 | 1 | 1 |
| trap_crate | 1 | 0 | 0 | 0 | 0 |
| fake_key | 2 | 0 | 1 | 0 | 1 |
| fake_invincible | 1 | 1 | 0 | 1 | 1 |
| flee_item | 1 | 0 | 0 | 0 | 1 |
| world_shift_item | 1 | 1 | 0 | 0 | 1 |
| cursed_coin | 1 | 1 | 0 | 0 | 1 |
| bomb_apple | 1 | 1 | 0 | 0 | 1 |
| magnet_coin | 1 | 0 | 0 | 0 | 0 |
| true_key | 2 | 2 | 0 | 0 | 2 |
| reverse_controls | 3 | 0 | 0 | 0 | 3 |
| gravity_flip | 5 | 0 | 0 | 0 | 5 |
| jump_mod | 2 | 0 | 0 | 0 | 2 |
| ice_friction | 6 | 0 | 0 | 0 | 0 |
| sticky_mud | 2 | 0 | 0 | 0 | 0 |
| time_warp | 1 | 0 | 0 | 0 | 1 |
| size_shift | 2 | 0 | 0 | 0 | 1 |
| camera_rotate | 2 | 0 | 0 | 0 | 2 |
| shadow_split | 1 | 1 | 1 | 1 | 1 |
| input_delay_zone | 1 | 0 | 0 | 0 | 1 |
| vortex_tracker | 1 | 1 | 0 | 0 | 1 |
| bumper_wall | 1 | 1 | 0 | 0 | 0 |
| flee_exit | 2 | 2 | 1 | 0 | 2 |
| trap_exit | 1 | 0 | 0 | 0 | 1 |
| fake_exit | 1 | 0 | 0 | 0 | 0 |
| last_second_trap | 2 | 2 | 0 | 2 | 2 |
| exit_to_start | 1 | 1 | 0 | 0 | 0 |
| fake_victory | 2 | 2 | 0 | 1 | 2 |
| true_level_start | 1 | 1 | 1 | 1 | 1 |
| fake_death_screen | 2 | 1 | 1 | 2 | 2 |
| fake_error_ui | 3 | 3 | 0 | 2 | 0 |
| ui_platform | 3 | 3 | 3 | 3 | 0 |
| multi_fake_exit | 1 | 0 | 0 | 0 | 0 |
| falling_text | 2 | 2 | 1 | 2 | 2 |
