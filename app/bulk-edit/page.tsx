'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
export const dynamic = 'force-dynamic'

type FieldType = 'text' | 'number' | 'bool'

interface TableConfig {
  label: string
  table: string
  columns: string[]
  types: Record<string, FieldType>
}

const TABLES: Record<string, TableConfig> = {
  seasonal: {
    label: 'Seasonal',
    table: 'seasonal_maintenance',
    columns: ['sp_no', 'spring_maintenance_guide', 'summer_maintenance_guide', 'autumn_maintenance_guide', 'winter_maintenance_guide', 'general_maintenance_notes', 'spring_care', 'summer_care', 'autumn_care', 'winter_care', 'research_status', 'data_source', 'research_notes', 'needs_verification'],
    types: {
      sp_no: 'number', spring_maintenance_guide: 'text', summer_maintenance_guide: 'text',
      autumn_maintenance_guide: 'text', winter_maintenance_guide: 'text', general_maintenance_notes: 'text',
      spring_care: 'text', summer_care: 'text', autumn_care: 'text', winter_care: 'text',
      research_status: 'text', data_source: 'text', research_notes: 'text', needs_verification: 'bool',
    },
  },
  fertiliser: {
    label: 'Fertiliser',
    table: 'fertilisation',
    columns: ['sp_no', 'species', 'p_tolerance', 'n_requirement', 'preferred_fertiliser_types', 'avoid_fertilisers', 'recommended_products', 'notes_schema', 'research_status', 'data_source', 'research_notes', 'needs_verification'],
    types: {
      sp_no: 'number', species: 'text', p_tolerance: 'text', n_requirement: 'text', preferred_fertiliser_types: 'text',
      avoid_fertilisers: 'text', recommended_products: 'text', notes_schema: 'text',
      research_status: 'text', data_source: 'text', research_notes: 'text', needs_verification: 'bool',
    },
  },
  pruning: {
    label: 'Pruning',
    table: 'pruning_protocols',
    columns: ['sp_no', 'pruning_core_rules', 'structural_pruning_timing', 'structural_pruning_method', 'structural_pruning_limits', 'post_flowering_pruning_timing', 'post_flowering_pruning_method', 'maintenance_pruning_timing', 'maintenance_pruning_method', 'old_wood_management', 'seasonal_timing_seq', 'recommended_techniques', 'common_mistakes', 'apical_management_strategy', 'branch_selection_rules', 'light_penetration_strategy', 'refinement_method', 'notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification'],
    types: {
      sp_no: 'number', pruning_core_rules: 'text', structural_pruning_timing: 'text', structural_pruning_method: 'text',
      structural_pruning_limits: 'text', post_flowering_pruning_timing: 'text', post_flowering_pruning_method: 'text',
      maintenance_pruning_timing: 'text', maintenance_pruning_method: 'text', old_wood_management: 'text',
      seasonal_timing_seq: 'text', recommended_techniques: 'text', common_mistakes: 'text',
      apical_management_strategy: 'text', branch_selection_rules: 'text', light_penetration_strategy: 'text',
      refinement_method: 'text', notes: 'text', research_status: 'text', data_source: 'text', research_notes: 'text',
      reference_urls: 'text', needs_verification: 'bool',
    },
  },
  nebari: {
    label: 'Nebari',
    table: 'nebari_root',
    columns: ['sp_no', 'root_architecture_type', 'natural_nebari_form', 'root_depth_tendency', 'root_spread_behaviour', 'development_speed', 'years_to_initial_nebari', 'years_to_mature_nebari', 'climate_influence_seq', 'taproot_removal_tolerance', 'radial_root_pruning_response', 'root_reduction_tolerance', 'fine_root_production', 'root_rot_susceptibility', 'ground_layering_suitability', 'tourniquet_method_suitability', 'root_grafting_success_rate', 'nebari_fusion_potential', 'best_techniques_for_species', 'typical_nebari_faults', 'underlying_causes', 'corrective_strategies', 'preferred_pot_depth', 'preferred_pot_width', 'surface_substrate_preference', 'moisture_preference', 'heat_sensitivity_at_root_base', 'ultimate_nebari_quality_potential', 'expected_mature_nebari_form', 'maintenance_requirements', 'ageing_notes', 'notes_for_future_development', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification'],
    types: {
      sp_no: 'number', root_architecture_type: 'text', natural_nebari_form: 'text', root_depth_tendency: 'text',
      root_spread_behaviour: 'text', development_speed: 'text', years_to_initial_nebari: 'text', years_to_mature_nebari: 'text',
      climate_influence_seq: 'text', taproot_removal_tolerance: 'text', radial_root_pruning_response: 'text',
      root_reduction_tolerance: 'text', fine_root_production: 'text', root_rot_susceptibility: 'text',
      ground_layering_suitability: 'text', tourniquet_method_suitability: 'text', root_grafting_success_rate: 'text',
      nebari_fusion_potential: 'text', best_techniques_for_species: 'text', typical_nebari_faults: 'text',
      underlying_causes: 'text', corrective_strategies: 'text', preferred_pot_depth: 'text', preferred_pot_width: 'text',
      surface_substrate_preference: 'text', moisture_preference: 'text', heat_sensitivity_at_root_base: 'text',
      ultimate_nebari_quality_potential: 'text', expected_mature_nebari_form: 'text', maintenance_requirements: 'text',
      ageing_notes: 'text', notes_for_future_development: 'text', research_status: 'text', data_source: 'text', research_notes: 'text',
      reference_urls: 'text', needs_verification: 'bool',
    },
  },
  barkchar: {
    label: 'Bark Character',
    table: 'bark_character',
    columns: ['sp_no', 'species', 'bark_texture_type', 'natural_bark_character', 'development_speed', 'years_to_corking_onset', 'years_to_mature_character', 'climate_influence_notes', 'best_techniques_for_species', 'typical_bark_faults', 'underlying_causes', 'corrective_strategies', 'ultimate_bark_quality_potential', 'expected_mature_bark_form', 'maintenance_requirements', 'ageing_notes', 'notes_for_future_development', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', bark_texture_type: 'text', natural_bark_character: 'text',
      development_speed: 'text', years_to_corking_onset: 'text', years_to_mature_character: 'text',
      climate_influence_notes: 'text', best_techniques_for_species: 'text', typical_bark_faults: 'text',
      underlying_causes: 'text', corrective_strategies: 'text', ultimate_bark_quality_potential: 'text',
      expected_mature_bark_form: 'text', maintenance_requirements: 'text', ageing_notes: 'text',
      notes_for_future_development: 'text', research_status: 'text', data_source: 'text',
      research_notes: 'text', reference_urls: 'text', needs_verification: 'bool', last_updated: 'text',
    },
  },
  propagation: {
    label: 'Propagation',
    table: 'propagation',
    columns: ['sp_no', 'species', 'seed_availability', 'seed_collection_timing', 'seed_pretreatment_required', 'germination_method', 'germination_timeframe', 'cutting_viability', 'cutting_method', 'other_propagation_methods', 'post_germination_care', 'propagation_difficulty_notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', seed_availability: 'text', seed_collection_timing: 'text',
      seed_pretreatment_required: 'text', germination_method: 'text', germination_timeframe: 'text',
      cutting_viability: 'text', cutting_method: 'text', other_propagation_methods: 'text',
      post_germination_care: 'text', propagation_difficulty_notes: 'text', research_status: 'text',
      data_source: 'text', research_notes: 'text', reference_urls: 'text', needs_verification: 'bool',
      last_updated: 'text',
    },
  },
  tapermove: {
    label: 'Taper & Movement',
    table: 'taper_movement',
    columns: ['sp_no', 'species', 'natural_taper_tendency', 'trunk_movement_potential', 'best_techniques_for_species', 'notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', natural_taper_tendency: 'text', trunk_movement_potential: 'text',
      best_techniques_for_species: 'text', notes: 'text', research_status: 'text', data_source: 'text',
      research_notes: 'text', reference_urls: 'text', needs_verification: 'bool', last_updated: 'text',
    },
  },
  regional: {
    label: 'Regional',
    table: 'regional_suitability',
    columns: ['sp_no', 'tropical_suitability', 'tropical_notes', 'tropical_risk', 'tropical_training_adjustments', 'tropical_soil_modifier', 'tropical_watering_modifier', 'subtropical_suitability', 'subtropical_notes', 'subtropical_risk', 'subtropical_training_adjustments', 'subtropical_soil_modifier', 'subtropical_watering_modifier', 'temperate_suitability', 'temperate_notes', 'temperate_risk', 'temperate_training_adjustments', 'temperate_soil_modifier', 'temperate_watering_modifier', 'cold_suitability', 'cold_notes', 'cold_risk', 'cold_training_adjustments', 'cold_soil_modifier', 'cold_watering_modifier', 'availability_australia', 'availability_notes', 'nursery_availability', 'wild_collection_status', 'research_status', 'data_source', 'research_notes', 'needs_verification'],
    types: {
      sp_no: 'number', tropical_suitability: 'text', tropical_notes: 'text', tropical_risk: 'text',
      tropical_training_adjustments: 'text', tropical_soil_modifier: 'text', tropical_watering_modifier: 'text',
      subtropical_suitability: 'text', subtropical_notes: 'text', subtropical_risk: 'text',
      subtropical_training_adjustments: 'text', subtropical_soil_modifier: 'text', subtropical_watering_modifier: 'text',
      temperate_suitability: 'text', temperate_notes: 'text', temperate_risk: 'text',
      temperate_training_adjustments: 'text', temperate_soil_modifier: 'text', temperate_watering_modifier: 'text',
      cold_suitability: 'text', cold_notes: 'text', cold_risk: 'text', cold_training_adjustments: 'text',
      cold_soil_modifier: 'text', cold_watering_modifier: 'text', availability_australia: 'text',
      availability_notes: 'text', nursery_availability: 'text', wild_collection_status: 'text',
      research_status: 'text', data_source: 'text', research_notes: 'text', needs_verification: 'bool',
    },
  },
  suitability: {
    label: 'Suitability',
    table: 'bonsai_suitability',
    columns: ['sp_no', 'bonsai_suitability', 'difficulty', 'recommended_bonsai_styles', 'vigor', 'vigor_notes', 'back_budding_ability', 'back_budding_notes', 'ramification_potential', 'ramification_notes', 'leaf_reduction_potential', 'leaf_reduction_notes', 'root_tolerance_score', 'root_tolerance_notes', 'wire_bend_tolerance', 'wire_bend_notes', 'native_bonus', 'nebari_potential_score', 'bark_character_score', 'taper_movement_score', 'longevity_score', 'final_bonsai_score', 'bonsai_tier', 'research_status', 'data_source', 'research_notes', 'needs_verification'],
    types: {
      sp_no: 'number', bonsai_suitability: 'text', difficulty: 'text', recommended_bonsai_styles: 'text',
      vigor: 'number', vigor_notes: 'text', back_budding_ability: 'number', back_budding_notes: 'text',
      ramification_potential: 'number', ramification_notes: 'text', leaf_reduction_potential: 'number',
      leaf_reduction_notes: 'text', root_tolerance_score: 'number', root_tolerance_notes: 'text',
      wire_bend_tolerance: 'number', wire_bend_notes: 'text', native_bonus: 'number',
      nebari_potential_score: 'number', bark_character_score: 'number', taper_movement_score: 'number',
      longevity_score: 'number', final_bonsai_score: 'number', bonsai_tier: 'text', research_status: 'text',
      data_source: 'text', research_notes: 'text', needs_verification: 'bool',
    },
  },
  tubestock: {
    label: 'Tubestock',
    table: 'tubestock_development',
    columns: ['sp_no', 'species', 'establishment_period_weeks', 'survival_rate_notes', 'common_failures', 'tubestock_potting_mix', 'first_pot_size', 'potting_on_schedule', 'initial_potting_timing', 'watering_frequency', 'fertilising_regime', 'recommended_fertiliser', 'growth_rate_expected', 'first_pruning_timing', 'first_structure_timing', 'root_establishment_notes', 'nursery_to_training_pot', 'revegetation_planting_notes', 'establishment_in_ground', 'weed_competition_tolerance', 'irrigation_requirement', 'species_specific_notes', 'early_wiring_trialled', 'early_wiring_outcome', 'early_wiring_trial_notes', 'record_complete', 'last_updated', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification'],
    types: {
      sp_no: 'number', species: 'text', establishment_period_weeks: 'number', survival_rate_notes: 'text',
      common_failures: 'text', tubestock_potting_mix: 'text', first_pot_size: 'text', potting_on_schedule: 'text',
      initial_potting_timing: 'text', watering_frequency: 'text', fertilising_regime: 'text',
      recommended_fertiliser: 'text', growth_rate_expected: 'text', first_pruning_timing: 'text',
      first_structure_timing: 'text', root_establishment_notes: 'text', nursery_to_training_pot: 'text',
      revegetation_planting_notes: 'text', establishment_in_ground: 'text', weed_competition_tolerance: 'text',
      irrigation_requirement: 'text', species_specific_notes: 'text', early_wiring_trialled: 'text', early_wiring_outcome: 'text', early_wiring_trial_notes: 'text', record_complete: 'bool',
      last_updated: 'text', research_status: 'text', data_source: 'text', research_notes: 'text',
      reference_urls: 'text', needs_verification: 'bool',
    },
  },
  advcare: {
    label: 'Adv Care',
    table: 'advanced_expert',
    columns: ['sp_no', 'species_reference', 'ph_target', 'acquisition_raw_material', 'aesthetics_exhibition_philosophy', 'advanced_structural_engineering', 'morphology_notes', 'cambial_notes', 'seasonal_physiology', 'energy_model', 'backbudding_notes', 'ramification_stages', 'root_notes', 'hormonal_model', 'needle_control', 'climate_notes', 'styling_biomechanics', 'development_years_1_3', 'development_years_4_6', 'development_years_7_8', 'development_years_9_10', 'repotting_season_notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification'],
    types: {
      sp_no: 'number', species_reference: 'text', ph_target: 'text', acquisition_raw_material: 'text',
      aesthetics_exhibition_philosophy: 'text', advanced_structural_engineering: 'text', morphology_notes: 'text',
      cambial_notes: 'text', seasonal_physiology: 'text', energy_model: 'text', backbudding_notes: 'text',
      ramification_stages: 'text', root_notes: 'text', hormonal_model: 'text', needle_control: 'text',
      climate_notes: 'text', styling_biomechanics: 'text', development_years_1_3: 'text',
      development_years_4_6: 'text', development_years_7_8: 'text', development_years_9_10: 'text',
      repotting_season_notes: 'text', research_status: 'text', data_source: 'text', research_notes: 'text',
      reference_urls: 'text', needs_verification: 'bool',
    },
  },
  careguide: {
    label: 'Care Guide',
    table: 'care_guide',
    columns: ['sp_no', 'growth_season', 'growth_season_notes', 'growth_plan', 'watering', 'watering_frequency', 'sun_exposure', 'light_requirements', 'fertilizing', 'best_fertiliser_australia', 'promote_growth', 'promote_back_budding', 'style_options', 'styling_considerations', 'technical_training_styling', 'pruning_refinement_protocols', 'wiring', 'branch_direction_after_wiring', 'repotting_guide', 'best_soil_mix', 'pests_and_diseases', 'climate_zone', 'zone_code', 'watering_summer_notes', 'watering_winter_notes', 'summer_sun_protection', 'frost_risk', 'min_temp_c', 'pruning_season', 'repotting_season', 'repotting_freq_yrs', 'record_complete', 'last_updated', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification'],
    types: {
      sp_no: 'number', growth_season: 'text', growth_season_notes: 'text', growth_plan: 'text',
      watering: 'text', watering_frequency: 'text', sun_exposure: 'text', light_requirements: 'text',
      fertilizing: 'text', best_fertiliser_australia: 'text', promote_growth: 'text', promote_back_budding: 'text',
      style_options: 'text', styling_considerations: 'text', technical_training_styling: 'text',
      pruning_refinement_protocols: 'text', wiring: 'text', branch_direction_after_wiring: 'text',
      repotting_guide: 'text', best_soil_mix: 'text', pests_and_diseases: 'text', climate_zone: 'text',
      zone_code: 'text', watering_summer_notes: 'text', watering_winter_notes: 'text', summer_sun_protection: 'text',
      frost_risk: 'text', min_temp_c: 'number', pruning_season: 'text', repotting_season: 'text',
      repotting_freq_yrs: 'text', record_complete: 'bool', last_updated: 'text', research_status: 'text',
      data_source: 'text', research_notes: 'text', reference_urls: 'text', needs_verification: 'bool',
    },
  },
  toxicity: {
    label: 'Toxicity',
    table: 'toxicity',
    columns: ['sp_no', 'species', 'toxicity_level', 'toxic_to_humans', 'toxic_to_pets', 'toxic_to_livestock', 'toxic_parts', 'toxic_principle', 'symptoms', 'severity_notes', 'first_aid_notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', toxicity_level: 'text', toxic_to_humans: 'bool',
      toxic_to_pets: 'bool', toxic_to_livestock: 'bool', toxic_parts: 'text', toxic_principle: 'text',
      symptoms: 'text', severity_notes: 'text', first_aid_notes: 'text', research_status: 'text',
      data_source: 'text', research_notes: 'text', reference_urls: 'text', needs_verification: 'bool',
      last_updated: 'text',
    },
  },
  placement: {
    label: 'Placement',
    table: 'placement_matrix',
    columns: ['sp_no', 'species', 'exposure_full_sun', 'exposure_full_sun_windy', 'exposure_morning_sun', 'exposure_dappled_shade', 'exposure_full_shade', 'exposure_variable_e', 'exposure_variable_f', 'seq_notes', 'national_notes', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', exposure_full_sun: 'text', exposure_full_sun_windy: 'text', exposure_morning_sun: 'text',
      exposure_dappled_shade: 'text', exposure_full_shade: 'text', exposure_variable_e: 'text',
      exposure_variable_f: 'text', seq_notes: 'text', national_notes: 'text', research_status: 'text',
      data_source: 'text', research_notes: 'text', reference_urls: 'text', needs_verification: 'bool',
      last_updated: 'text',
    },
  },
  potstyle: {
    label: 'Pot & Style',
    table: 'pot_style_matching',
    columns: ['sp_no', 'species', 'habitat_geology_type', 'recommended_pot_colour', 'recommended_pot_texture', 'recommended_pot_shape', 'recommended_pot_depth', 'glazed_or_unglazed', 'recommended_bonsai_style', 'style_notes', 'companion_plants', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'last_updated'],
    types: {
      sp_no: 'number', species: 'text', habitat_geology_type: 'text', recommended_pot_colour: 'text',
      recommended_pot_texture: 'text', recommended_pot_shape: 'text', recommended_pot_depth: 'text',
      glazed_or_unglazed: 'text', recommended_bonsai_style: 'text', style_notes: 'text', companion_plants: 'text',
      research_status: 'text', data_source: 'text', research_notes: 'text', reference_urls: 'text',
      needs_verification: 'bool', last_updated: 'text',
    },
  },
  varcare: {
    label: 'Var Effective Care',
    table: 'variant_effective_care',
    columns: ['sp_no', 'variant_name', 'parent_sp_no', 'effective_watering', 'effective_soil_mix', 'effective_repotting', 'effective_fertilising', 'effective_winter_care', 'effective_species_notes'],
    types: {
      sp_no: 'number', variant_name: 'text', parent_sp_no: 'number', effective_watering: 'text',
      effective_soil_mix: 'text', effective_repotting: 'text', effective_fertilising: 'text',
      effective_winter_care: 'text', effective_species_notes: 'text',
    },
  },
  varoverrides: {
    label: 'Var Overrides',
    table: 'variant_overrides',
    columns: ['sp_no', 'variant_name', 'override_repotting_cycles', 'override_soil_preferences', 'override_fertilisation_patterns', 'override_watering_times', 'override_watering_notes', 'override_winter_protection', 'override_important_species_info', 'override_detailed_general_overview'],
    types: {
      sp_no: 'number', variant_name: 'text', override_repotting_cycles: 'text',
      override_soil_preferences: 'text', override_fertilisation_patterns: 'text',
      override_watering_times: 'text', override_watering_notes: 'text', override_winter_protection: 'text',
      override_important_species_info: 'text', override_detailed_general_overview: 'text',
    },
  },
  species: {
    label: 'Species',
    table: 'species',
    columns: ['sp_no', 'species', 'pure_species', 'species_epithet', 'cultivar', 'species_genus', 'common_name', 'species_family', 'tree_type', 'australian_native', 'species_origin', 'species_notes', 'natural_habitat', 'research_status', 'data_source', 'research_notes', 'reference_urls', 'needs_verification', 'taxon_type', 'review_status', 'review_notes', 'verified_by', 'last_researched', 'reference_photo', 'image_url'],
    types: {
      sp_no: 'number', species: 'text', pure_species: 'bool', species_epithet: 'text',
      cultivar: 'text', species_genus: 'text', common_name: 'text', species_family: 'text',
      tree_type: 'text', australian_native: 'bool', species_origin: 'text',
      species_notes: 'text', natural_habitat: 'text', research_status: 'text', data_source: 'text',
      research_notes: 'text', reference_urls: 'text', needs_verification: 'bool', taxon_type: 'text',
      review_status: 'text', review_notes: 'text', verified_by: 'text', last_researched: 'text',
      reference_photo: 'text', image_url: 'text',
    },
  },
  variants: {
    label: 'Variants',
    table: 'variants',
    columns: ['sp_no', 'parent_sp_no', 'variant_name', 'common_name', 'rating', 'variant_type', 'botanical_rank', 'is_hybrid', 'hybrid_parent_1', 'hybrid_parent_2', 'notes', 'species_origin', 'natural_habitat', 'species_notes', 'image_url'],
    types: {
      sp_no: 'number', parent_sp_no: 'number', variant_name: 'text', common_name: 'text',
      rating: 'text', variant_type: 'text', botanical_rank: 'text', is_hybrid: 'bool',
      hybrid_parent_1: 'text', hybrid_parent_2: 'text', notes: 'text',
      species_origin: 'text', natural_habitat: 'text', species_notes: 'text', image_url: 'text',
    },
  },
}

function coerce(raw: string, type: FieldType): any {
  const trimmed = (raw ?? '').trim()
  // '.' is the universal "leave blank / skip" placeholder used in TSV batches,
  // so it must resolve to null the same way an empty cell does, for every column type.
  if (trimmed === '' || trimmed === '.') return null
  if (type === 'number') {
    const n = Number(trimmed)
    return isNaN(n) ? null : n
  }
  if (type === 'bool') {
    const upper = trimmed.toUpperCase()
    if (upper === 'TRUE' || upper === '1') return true
    if (upper === 'FALSE' || upper === '0') return false
    return null
  }
  return trimmed
}

function formatCell(v: any): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
  return String(v)
}

export default function BulkEditPage() {
  const [activeTab, setActiveTab] = useState<string>('species')
  const [tsvText, setTsvText] = useState('')
  const [parsedRows, setParsedRows] = useState<any[]>([])
  const [existingMap, setExistingMap] = useState<Record<number, any>>({})
  const [parseError, setParseError] = useState('')
  const [checking, setChecking] = useState(false)
  const [applying, setApplying] = useState(false)
  const [skipBlanks, setSkipBlanks] = useState(true)
  const [result, setResult] = useState('')
  const [copied, setCopied] = useState(false)

  const config = TABLES[activeTab]

  function switchTab(tab: string) {
    setActiveTab(tab)
    setTsvText('')
    setParsedRows([])
    setExistingMap({})
    setParseError('')
    setResult('')
  }

  function copyHeaderTemplate() {
    navigator.clipboard.writeText(config.columns.join('\t'))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  async function handlePreview() {
    setParseError('')
    setResult('')
    const lines = tsvText.split('\n').map(l => l.replace(/\r$/, '')).filter(l => l.trim() !== '')
    if (lines.length === 0) {
      setParseError('Paste some TSV rows first.')
      return
    }

    const rows: any[] = []
    for (let i = 0; i < lines.length; i++) {
      const cells = lines[i].split('\t')
      if (cells.length !== config.columns.length) {
        setParseError(`Row ${i + 1} has ${cells.length} columns, expected ${config.columns.length}. Check for missing tabs or an extra column.`)
        return
      }
      const rowObj: any = {}
      config.columns.forEach((col, idx) => {
        rowObj[col] = coerce(cells[idx], config.types[col])
      })
      if (rowObj.sp_no === null) {
        setParseError(`Row ${i + 1} is missing a valid sp_no.`)
        return
      }
      rows.push(rowObj)
    }

    setChecking(true)
    const spNos = rows.map(r => r.sp_no)
    const { data, error } = await supabase
      .from(config.table)
      .select('*')
      .in('sp_no', spNos)
    setChecking(false)

    if (error) {
      setParseError('Error checking existing rows: ' + error.message)
      return
    }

    const map: Record<number, any> = {}
    ;(data || []).forEach((r: any) => { map[r.sp_no] = r })
    setExistingMap(map)
    setParsedRows(rows)
  }

  async function handleApply() {
    setApplying(true)
    setResult('')

    const upsertRows = parsedRows.map(row => {
      const existing = existingMap[row.sp_no]
      if (!existing) return row
      if (!skipBlanks) return row
      const merged: any = { sp_no: row.sp_no }
      config.columns.forEach(col => {
        if (col === 'sp_no') return
        merged[col] = row[col] !== null ? row[col] : existing[col]
      })
      return merged
    })

    // All tables in this tool have RLS locked down as of session 23 (no anon
    // writes — the previous "public" role write policies were closed after
    // discovering the Standing Audit Kit's check only ever matched literal
    // role 'anon', silently missing every 'public'-granted policy). `variants`
    // and `variant_overrides` already had dedicated service-role routes from
    // an earlier session; every other table now routes through the new
    // generic /api/admin-table proxy instead.
    let error: any = null
    if (config.table === 'variants' || config.table === 'variant_overrides') {
      const apiPath = config.table === 'variants' ? '/api/variants' : '/api/variant-overrides'
      const res = await fetch(apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(upsertRows),
      })
      if (!res.ok) {
        const data = await res.json()
        error = { message: data.error }
      }
    } else {
      const res = await fetch('/api/admin-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ table: config.table, rows: upsertRows }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        error = { message: data.error || `Request failed (${res.status})` }
      }
    }

    setApplying(false)

    if (error) {
      setResult('Error applying changes: ' + error.message)
      return
    }

    setResult(`Successfully applied ${upsertRows.length} row(s) to ${config.label}.`)
    setTsvText('')
    setParsedRows([])
    setExistingMap({})
  }

  const inputStyle = { width: '100%', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px', fontSize: '13px', fontFamily: 'monospace', boxSizing: 'border-box' as const }

  return (
    <main style={{ maxWidth: '900px', margin: '0 auto', padding: '16px' }}>
      <a href="/" style={{ fontSize: '13px', color: '#6b7280', textDecoration: 'none', display: 'block', marginBottom: '8px' }}>&larr; Admin Home</a>
      <h1 style={{ fontSize: '24px', fontWeight: '700', margin: '0 0 16px' }}>Bulk Edit</h1>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        {Object.keys(TABLES).map(key => (
          <button
            key={key}
            onClick={() => switchTab(key)}
            style={{
              padding: '8px 16px', borderRadius: '8px', fontSize: '14px', fontWeight: '600',
              border: activeTab === key ? '1px solid #2563eb' : '1px solid #e2e8f0',
              background: activeTab === key ? '#2563eb' : '#fff',
              color: activeTab === key ? '#fff' : '#374151',
              cursor: 'pointer',
            }}
          >
            {TABLES[key].label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <span style={{ fontSize: '13px', color: '#6b7280' }}>
          Paste TSV — no header row, columns in this order:
        </span>
        <button
          onClick={copyHeaderTemplate}
          style={{ fontSize: '12px', padding: '6px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', background: '#f9fafb', cursor: 'pointer', color: '#374151' }}
        >
          {copied ? 'Copied!' : 'Copy Header Template'}
        </button>
      </div>
      <p style={{ fontSize: '11px', color: '#9ca3af', fontFamily: 'monospace', marginBottom: '8px', wordBreak: 'break-all' }}>
        {config.columns.join(' | ')}
      </p>

      <textarea
        value={tsvText}
        onChange={e => setTsvText(e.target.value)}
        placeholder="Paste TSV rows here..."
        rows={8}
        style={{ ...inputStyle, marginBottom: '12px' }}
      />

      {parseError && (
        <p style={{ color: '#dc2626', fontSize: '13px', marginBottom: '12px' }}>{parseError}</p>
      )}

      <button
        onClick={handlePreview}
        disabled={checking}
        style={{ background: checking ? '#93c5fd' : '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 20px', fontSize: '14px', fontWeight: '600', cursor: checking ? 'not-allowed' : 'pointer', marginBottom: '16px' }}
      >
        {checking ? 'Checking...' : 'Preview Diff'}
      </button>

      {parsedRows.length > 0 && (
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', marginBottom: '12px' }}>
            <input type="checkbox" checked={skipBlanks} onChange={e => setSkipBlanks(e.target.checked)} />
            Skip blank cells (don't overwrite existing data with empty values)
          </label>

          {parsedRows.map(row => {
            const existing = existingMap[row.sp_no]
            const isNew = !existing
            return (
              <div key={row.sp_no} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontWeight: '700', fontSize: '14px' }}>sp_no {row.sp_no}</span>
                  <span style={{ fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '20px', background: isNew ? '#dcfce7' : '#fef3c7', color: isNew ? '#16a34a' : '#b45309' }}>
                    {isNew ? 'NEW' : 'UPDATE'}
                  </span>
                </div>
                {!isNew && (
                  <div style={{ fontSize: '12px' }}>
                    {config.columns.filter(col => col !== 'sp_no' && row[col] !== null && row[col] !== existing[col]).map(col => (
                      <div key={col} style={{ display: 'flex', gap: '8px', padding: '2px 0', borderTop: '1px solid #f1f5f9' }}>
                        <span style={{ color: '#6b7280', minWidth: '140px' }}>{col}</span>
                        <span style={{ color: '#dc2626', textDecoration: 'line-through' }}>{formatCell(existing[col])}</span>
                        <span style={{ color: '#16a34a' }}>&rarr; {formatCell(row[col])}</span>
                      </div>
                    ))}
                    {config.columns.filter(col => col !== 'sp_no' && row[col] !== null && row[col] !== existing[col]).length === 0 && (
                      <p style={{ color: '#9ca3af' }}>No changes to existing data.</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}

          <button
            onClick={handleApply}
            disabled={applying}
            style={{ width: '100%', background: applying ? '#86efac' : '#16a34a', color: '#fff', border: 'none', borderRadius: '8px', padding: '12px', fontSize: '15px', fontWeight: '700', cursor: applying ? 'not-allowed' : 'pointer', marginTop: '8px' }}
          >
            {applying ? 'Applying...' : `Apply ${parsedRows.length} Row(s) to ${config.label}`}
          </button>
        </div>
      )}

      {result && (
        <p style={{ fontSize: '14px', color: result.startsWith('Error') ? '#dc2626' : '#16a34a', marginTop: '12px' }}>{result}</p>
      )}
    </main>
  )
}
