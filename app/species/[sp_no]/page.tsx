'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { readCollection } from '@/lib/collectionRead'
import { supabase } from '@/lib/supabase'
import { uploadPhoto } from '@/lib/uploadPhoto'
import VariantsSection from '@/components/VariantsSection'
import GrowerVerdicts from '@/components/GrowerVerdicts'
import SpeciesImageGallery from '@/components/SpeciesImageGallery'
import { ASPECTS } from '@/lib/howToAspects'

// Routes writes through /api/admin-table (service role, RLS bypass) instead
// of the anon client directly — these tables no longer have anon UPDATE
// policies as of session 23's RLS lockdown. Returns an { error } shape
// compatible with the existing Promise.all(saves) / results.filter(r=>r.error)
// pattern below, so the rest of handleSave needed no other changes.
async function adminPatch(table: string, id: any, fields: Record<string, any>) {
  const res = await fetch('/api/admin-table', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ table, id, ...fields }),
  })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    return { error: { message: data.error || `Request failed (${res.status})` } }
  }
  return { error: null }
}

function Section({ title, children }: { title: string, children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{
      border: '1px solid #ded4bd',
      borderRadius: '14px',
      marginBottom: '14px',
      background: '#fffdf9',
      overflow: 'hidden',
      boxShadow: open ? '0 2px 10px rgba(63,82,40,0.06)' : 'none',
    }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          textAlign: 'left',
          padding: '18px 22px',
          fontWeight: 600,
          fontSize: '17px',
          letterSpacing: '0.02em',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: open ? '#f3efe2' : 'transparent',
          color: '#3f5228',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        {title}
        <span style={{ color: '#8a9a6d', fontSize: '13px' }}>{open ? '▲ collapse' : '▼ expand'}</span>
      </button>
      {open && <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '22px' }}>{children}</div>}
    </div>
  )
}

function Field({ label, value, onChange, type = 'text', hint }: {
  label: string, value: any, onChange: (v: string) => void, type?: string, hint?: string
}) {
  const [focused, setFocused] = useState(false)
  const baseBorder = focused ? '1.5px solid #7a9c42' : '1.5px solid #e2dac2'
  const boxShadow = focused ? '0 0 0 3px rgba(122,156,66,0.15)' : 'none'
  return (
    <div>
      <label style={{
        display: 'block',
        fontSize: '13px',
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        color: '#8a7f5f',
        marginBottom: hint ? '2px' : '6px',
      }}>{label}</label>
      {hint && (
        <div style={{
          fontSize: '12.5px',
          fontWeight: 400,
          textTransform: 'none',
          letterSpacing: 'normal',
          color: '#a39a7c',
          marginBottom: '6px',
        }}>({hint})</div>
      )}
      {type === 'textarea'
        ? <textarea
            value={value || ''}
            onChange={e => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              minHeight: '190px',
              border: baseBorder,
              boxShadow,
              borderRadius: '10px',
              padding: '14px 16px',
              fontSize: '17px',
              lineHeight: 1.7,
              fontFamily: 'inherit',
              color: '#2b2620',
              background: '#fffefb',
              resize: 'vertical',
              outline: 'none',
              transition: 'border-color 0.15s, box-shadow 0.15s',
            }}
            rows={8}
          />
        : <input
            type="text"
            value={value || ''}
            onChange={e => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={{
              width: '100%',
              boxSizing: 'border-box',
              border: baseBorder,
              boxShadow,
              borderRadius: '10px',
              padding: '12px 16px',
              fontSize: '17px',
              color: '#2b2620',
              background: '#fffefb',
              outline: 'none',
              transition: 'border-color 0.15s, box-shadow 0.15s',
            }}
          />
      }
    </div>
  )
}

function SpeciesPhotoField({ value, onChange, attribution, onAttributionChange }: { value: string, onChange: (v: string) => void, attribution?: string, onAttributionChange?: (v: string) => void }) {
  const [uploading, setUploading] = useState(false)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const publicUrl = await uploadPhoto(file, 'species-photos')
      onChange(publicUrl)
      // Own photos need no external attribution (Steve holds the copyright),
      // but an auto copyright caption is applied so it's protected once the
      // site goes public. Only fires for uploads through this field — the
      // separate CC-sourced pipeline (Image Manager -> Gallery "Set as
      // reference") continues to carry its own real attribution text and is
      // untouched by this.
      onAttributionChange?.('© Bonsai Australis')
    } catch (err: any) {
      alert('Upload failed: ' + err.message)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  return (
    <div style={{ marginBottom: '18px' }}>
      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#8a7f5f', marginBottom: '6px' }}>Reference Photo</label>
      {value && <img src={value} alt="Reference" style={{width:'100%',maxHeight:'500px',objectFit:'contain',borderRadius:'8px',marginBottom:'8px',border:'1px solid #e2e8f0',background:'#f3efe2'}} />}
      {value && (
        <div style={{ marginBottom: '8px' }}>
          <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#8a7f5f', marginBottom: '3px' }}>Photo credit / attribution (shown as a caption on the public site)</label>
          <input
            value={attribution || ''}
            onChange={e => onAttributionChange?.(e.target.value)}
            placeholder="e.g. © Bonsai Australis, or CC credit text"
            style={{ width: '100%', boxSizing: 'border-box', border: '1.5px solid #e2dac2', borderRadius: '8px', padding: '8px 12px', fontSize: '13px', color: '#2b2620', background: '#fffefb', outline: 'none' }}
          />
        </div>
      )}
      <div style={{ display: 'flex', gap: '8px' }}>
        <label htmlFor="species-ref-photo" style={{ flex: 1, textAlign: 'center', background: '#f3efe2', border: '1.5px solid #e2dac2', borderRadius: '10px', padding: '11px 14px', fontSize: '15px', cursor: 'pointer', color: '#2b2620' }}>
          {uploading ? 'Uploading...' : value ? '📷 Replace Photo' : '📷 Add Reference Photo'}
        </label>
        <input id="species-ref-photo" type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} disabled={uploading} />
        {value && (
          <button
            type="button"
            onClick={() => { onChange(''); onAttributionChange?.('') }}
            style={{
              color: '#c04545', fontSize: '15px', fontWeight: 600, padding: '11px 18px',
              background: '#faf0f0', border: '1.5px solid #eecccc', borderRadius: '10px', cursor: 'pointer',
            }}
          >
            ✕ Remove
          </button>
        )}
      </div>
    </div>
  )
}

// jsPDF's built-in 'helvetica' font only supports WinAnsiEncoding (~Windows-1252,
// which covers standard ASCII plus common extras like °, ×, em/en-dash, curly
// quotes, and bullet). Characters outside that table - Greek letters (Δ),
// arrows (→), and similar - have no glyph mapping and render as garbage, or
// throw off splitTextToSize's width calculation for the rest of the line.
// Convert known problem characters to a plain-text equivalent, and strip
// anything else outside the WinAnsi-safe range as a last resort.
function sanitizeForPDF(s: string): string {
  return s
    .replace(/Δ/g, 'Delta ')
    .replace(/[ΩαβγθλμπσφωΣ]/g, '')        // strip other stray Greek letters if present
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/⇒/g, '=>')
    .replace(/[\u2010\u2011\u2012\u2015]/g, '-')  // non-breaking/figure/horizontal-bar hyphens -> plain hyphen
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014\u2022]/g, '') // keep ASCII + WinAnsi/Latin-1 range (covers °, ×, etc.) + common typographic extras
}

function formatVal(v: any): string {
  if (v === null || v === undefined || v === '') return '— not set —'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return sanitizeForPDF(String(v))
}

export default function SpeciesDetail() {
  const params = useParams()
  const spNo = params.sp_no

  const [prevNext, setPrevNext] = useState<{prev: number|null, next: number|null}>({prev: null, next: null})
  const [species, setSpecies] = useState<any>(null)
  const [suitability, setSuitability] = useState<any>(null)
  const [careGuide, setCareGuide] = useState<any>(null)
  const [fertilisation, setFertilisation] = useState<any>(null)
  const [pruning, setPruning] = useState<any>(null)
  const [nebari, setNebari] = useState<any>(null)
  const [barkChar, setBarkChar] = useState<any>(null)
  const [propagation, setPropagation] = useState<any>(null)
  const [taperMove, setTaperMove] = useState<any>(null)
  const [tubestockDev, setTubestockDev] = useState<any>(null)
  const [tubestockInv, setTubestockInv] = useState<any[]>([])
  const [seasonal, setSeasonal] = useState<any>(null)
  const [advanced, setAdvanced] = useState<any>(null)
  const [regional, setRegional] = useState<any>(null)
  const [placement, setPlacement] = useState<any>(null)
  const [toxicity, setToxicity] = useState<any>(null)
  const [collectionTrees, setCollectionTrees] = useState<any[]>([])
  const [completeness, setCompleteness] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [generatingReport, setGeneratingReport] = useState<string | null>(null)
  const [howToOpen, setHowToOpen] = useState(false)
  const [howToTask, setHowToTask] = useState<string>('all')
  const [howToGuides, setHowToGuides] = useState<string[]>([])
  useEffect(() => {
    if (!howToOpen || !species?.sp_no) return
    fetch(`/api/how-to-sheet/tasks?sp_no=${species.sp_no}`).then(r => r.json()).then(d => setHowToGuides(d.guides ?? [])).catch(() => {})
  }, [howToOpen, species?.sp_no])
  const [spotlightUrl, setSpotlightUrl] = useState<string | null>(null)

  useEffect(() => {
    async function fetchAll() {
      const [speciesRes, suitRes, careRes, fertRes, pruneRes, nebRes, barkRes, propRes, taperRes, tubDevRes, tubInvRes, seasRes, advRes, regRes, placeRes, toxRes, collRes, prevRes, nextRes, compRes] = await Promise.all([
        supabase.from('species').select('*').eq('sp_no', spNo).single(),
        supabase.from('bonsai_suitability').select('*').eq('sp_no', spNo).single(),
        supabase.from('care_guide').select('*').eq('sp_no', spNo).single(),
        supabase.from('fertilisation').select('*').eq('sp_no', spNo).single(),
        supabase.from('pruning_protocols').select('*').eq('sp_no', spNo).single(),
        supabase.from('nebari_root').select('*').eq('sp_no', spNo).single(),
        supabase.from('bark_character').select('*').eq('sp_no', spNo).single(),
        supabase.from('propagation').select('*').eq('sp_no', spNo).single(),
        supabase.from('taper_movement').select('*').eq('sp_no', spNo).single(),
        supabase.from('tubestock_development').select('*').eq('sp_no', spNo).single(),
        fetch(`/api/tubestock?sp_no=${spNo}`).then(async r => {
          const json = await r.json()
          return r.ok ? { data: json, error: null } : { data: null, error: { message: json.error } }
        }),
        supabase.from('seasonal_maintenance').select('*').eq('sp_no', spNo).single(),
        supabase.from('advanced_expert').select('*').eq('sp_no', spNo).single(),
        supabase.from('regional_suitability').select('*').eq('sp_no', spNo).single(),
        supabase.from('placement_matrix').select('*').eq('sp_no', spNo).single(),
        supabase.from('toxicity').select('*').eq('sp_no', spNo).single(),
        readCollection({ select: 'collection_id, display_name, tree_name, image_url, status, health_status, variant_sp_no', sp_no: String(spNo), order: 'display_name', asc: '1' }),
        supabase.from('species').select('sp_no').lt('sp_no', spNo).order('sp_no', { ascending: false }).limit(1).single(),
        supabase.from('species').select('sp_no').gt('sp_no', spNo).order('sp_no', { ascending: true }).limit(1).single(),
        supabase.from('species_completeness').select('overall_completeness, taxonomy_complete, scoring_complete, care_guide_complete, seasonal_complete, fertilisation_complete, pruning_complete, nebari_complete, regional_complete, tubestock_complete, advanced_complete').eq('sp_no', spNo).single(),
      ])
      if (speciesRes.error) setError(speciesRes.error.message)
      else setSpecies(speciesRes.data)
      if (!suitRes.error) setSuitability(suitRes.data)
      if (!careRes.error) setCareGuide(careRes.data)
      if (!fertRes.error) setFertilisation(fertRes.data)
      if (!pruneRes.error) setPruning(pruneRes.data)
      if (!nebRes.error) setNebari(nebRes.data)
      if (!barkRes.error) setBarkChar(barkRes.data)
      if (!propRes.error) setPropagation(propRes.data)
      if (!taperRes.error) setTaperMove(taperRes.data)
      if (!tubDevRes.error) setTubestockDev(tubDevRes.data)
      if (!tubInvRes.error) setTubestockInv(tubInvRes.data || [])
      if (!seasRes.error) setSeasonal(seasRes.data)
      if (!advRes.error) setAdvanced(advRes.data)
      if (!regRes.error) setRegional(regRes.data)
      if (!placeRes.error) setPlacement(placeRes.data)
      if (!toxRes.error) setToxicity(toxRes.data)
      if (!collRes.error) setCollectionTrees(collRes.data || [])
      if (!compRes.error) setCompleteness(compRes.data)
      setPrevNext({ prev: prevRes.data?.sp_no ?? null, next: nextRes.data?.sp_no ?? null })
      setLoading(false)
    }
    fetchAll()
  }, [spNo])

  function updateSpecies(field: string, value: any) { setSpecies((prev: any) => ({ ...prev, [field]: value })) }
  function updateSuitability(field: string, value: any) { setSuitability((prev: any) => ({ ...prev, [field]: value })) }
  function updateCareGuide(field: string, value: any) { setCareGuide((prev: any) => ({ ...prev, [field]: value })) }
  function updateFertilisation(field: string, value: any) { setFertilisation((prev: any) => ({ ...prev, [field]: value })) }
  function updatePruning(field: string, value: any) { setPruning((prev: any) => ({ ...prev, [field]: value })) }
  function updateNebari(field: string, value: any) { setNebari((prev: any) => ({ ...prev, [field]: value })) }
  function updateBarkChar(field: string, value: any) { setBarkChar((prev: any) => ({ ...prev, [field]: value })) }
  function updatePropagation(field: string, value: any) { setPropagation((prev: any) => ({ ...prev, [field]: value })) }
  function updateTaperMove(field: string, value: any) { setTaperMove((prev: any) => ({ ...prev, [field]: value })) }
  function updateTubestockDev(field: string, value: any) { setTubestockDev((prev: any) => ({ ...prev, [field]: value })) }
  function updateSeasonal(field: string, value: any) { setSeasonal((prev: any) => ({ ...prev, [field]: value })) }
  function updateAdvanced(field: string, value: any) { setAdvanced((prev: any) => ({ ...prev, [field]: value })) }
  function updateRegional(field: string, value: any) { setRegional((prev: any) => ({ ...prev, [field]: value })) }
  function updatePlacement(field: string, value: any) { setPlacement((prev: any) => ({ ...prev, [field]: value })) }
  function updateToxicity(field: string, value: any) { setToxicity((prev: any) => ({ ...prev, [field]: value })) }

  async function handleSave() {
    setSaving(true)
    setSaveMessage(null)
    const saves: any[] = [
      adminPatch('species', spNo, {
        species: species.species,
        common_name: species.common_name,
        species_genus: species.species_genus,
        species_epithet: species.species_epithet,
        species_family: species.species_family,
        tree_type: species.tree_type,
        pure_species: species.pure_species,
        australian_native: species.australian_native,
        species_origin: species.species_origin,
        natural_habitat: species.natural_habitat,
        species_notes: species.species_notes,
        research_notes: species.research_notes,
        research_status: species.research_status,
        reference_photo: species.reference_photo,
        reference_photo_attribution: species.reference_photo_attribution,
        review_status: species.review_status,
        review_notes: species.review_notes,
      }),
    ]
    if (suitability) saves.push(adminPatch('bonsai_suitability', spNo, {
      bonsai_suitability: suitability.bonsai_suitability,
      difficulty: suitability.difficulty,
      recommended_bonsai_styles: suitability.recommended_bonsai_styles,
      vigor: suitability.vigor,
      vigor_notes: suitability.vigor_notes,
      back_budding_ability: suitability.back_budding_ability,
      back_budding_notes: suitability.back_budding_notes,
      ramification_potential: suitability.ramification_potential,
      ramification_notes: suitability.ramification_notes,
      leaf_reduction_potential: suitability.leaf_reduction_potential,
      leaf_reduction_notes: suitability.leaf_reduction_notes,
      root_tolerance_score: suitability.root_tolerance_score,
      root_tolerance_notes: suitability.root_tolerance_notes,
      wire_bend_tolerance: suitability.wire_bend_tolerance,
      wire_bend_notes: suitability.wire_bend_notes,
      nebari_potential_score: suitability.nebari_potential_score,
      bark_character_score: suitability.bark_character_score,
      taper_movement_score: suitability.taper_movement_score,
      longevity_score: suitability.longevity_score,
      native_bonus: suitability.native_bonus,
      final_bonsai_score: suitability.final_bonsai_score,
      bonsai_tier: suitability.bonsai_tier,
    }))
    if (careGuide) saves.push(adminPatch('care_guide', spNo, {
      growth_season: careGuide.growth_season,
      growth_season_notes: careGuide.growth_season_notes,
      growth_plan: careGuide.growth_plan,
      watering: careGuide.watering,
      watering_frequency: careGuide.watering_frequency,
      sun_exposure: careGuide.sun_exposure,
      light_requirements: careGuide.light_requirements,
      fertilizing: careGuide.fertilizing,
      best_fertiliser_australia: careGuide.best_fertiliser_australia,
      promote_growth: careGuide.promote_growth,
      promote_back_budding: careGuide.promote_back_budding,
      style_options: careGuide.style_options,
      styling_considerations: careGuide.styling_considerations,
      technical_training_styling: careGuide.technical_training_styling,
      pruning_refinement_protocols: careGuide.pruning_refinement_protocols,
      wiring: careGuide.wiring,
      branch_direction_after_wiring: careGuide.branch_direction_after_wiring,
      repotting_guide: careGuide.repotting_guide,
      best_soil_mix: careGuide.best_soil_mix,
      pests_and_diseases: careGuide.pests_and_diseases,
      climate_zone: careGuide.climate_zone,
      watering_summer_notes: careGuide.watering_summer_notes,
      watering_winter_notes: careGuide.watering_winter_notes,
      summer_sun_protection: careGuide.summer_sun_protection,
      frost_risk: careGuide.frost_risk,
      min_temp_c: careGuide.min_temp_c,
      pruning_season: careGuide.pruning_season,
      repotting_season: careGuide.repotting_season,
      repotting_freq_yrs: careGuide.repotting_freq_yrs,
    }))
    if (fertilisation) saves.push(adminPatch('fertilisation', spNo, {
      p_tolerance: fertilisation.p_tolerance,
      n_requirement: fertilisation.n_requirement,
      preferred_fertiliser_types: fertilisation.preferred_fertiliser_types,
      avoid_fertilisers: fertilisation.avoid_fertilisers,
      recommended_products: fertilisation.recommended_products,
      notes_schema: fertilisation.notes_schema,
    }))
    if (pruning) saves.push(adminPatch('pruning_protocols', spNo, {
      pruning_core_rules: pruning.pruning_core_rules,
      structural_pruning_timing: pruning.structural_pruning_timing,
      structural_pruning_method: pruning.structural_pruning_method,
      structural_pruning_limits: pruning.structural_pruning_limits,
      post_flowering_pruning_timing: pruning.post_flowering_pruning_timing,
      post_flowering_pruning_method: pruning.post_flowering_pruning_method,
      maintenance_pruning_timing: pruning.maintenance_pruning_timing,
      maintenance_pruning_method: pruning.maintenance_pruning_method,
      old_wood_management: pruning.old_wood_management,
      seasonal_timing_seq: pruning.seasonal_timing_seq,
      recommended_techniques: pruning.recommended_techniques,
      common_mistakes: pruning.common_mistakes,
      apical_management_strategy: pruning.apical_management_strategy,
      branch_selection_rules: pruning.branch_selection_rules,
      light_penetration_strategy: pruning.light_penetration_strategy,
      refinement_method: pruning.refinement_method,
      notes: pruning.notes,
    }))
    if (nebari) saves.push(adminPatch('nebari_root', spNo, {
      root_architecture_type: nebari.root_architecture_type,
      natural_nebari_form: nebari.natural_nebari_form,
      root_depth_tendency: nebari.root_depth_tendency,
      root_spread_behaviour: nebari.root_spread_behaviour,
      development_speed: nebari.development_speed,
      years_to_initial_nebari: nebari.years_to_initial_nebari,
      years_to_mature_nebari: nebari.years_to_mature_nebari,
      climate_influence_seq: nebari.climate_influence_seq,
      taproot_removal_tolerance: nebari.taproot_removal_tolerance,
      radial_root_pruning_response: nebari.radial_root_pruning_response,
      root_reduction_tolerance: nebari.root_reduction_tolerance,
      fine_root_production: nebari.fine_root_production,
      root_rot_susceptibility: nebari.root_rot_susceptibility,
      ground_layering_suitability: nebari.ground_layering_suitability,
      tourniquet_method_suitability: nebari.tourniquet_method_suitability,
      root_grafting_success_rate: nebari.root_grafting_success_rate,
      nebari_fusion_potential: nebari.nebari_fusion_potential,
      best_techniques_for_species: nebari.best_techniques_for_species,
      typical_nebari_faults: nebari.typical_nebari_faults,
      underlying_causes: nebari.underlying_causes,
      corrective_strategies: nebari.corrective_strategies,
      preferred_pot_depth: nebari.preferred_pot_depth,
      preferred_pot_width: nebari.preferred_pot_width,
      surface_substrate_preference: nebari.surface_substrate_preference,
      moisture_preference: nebari.moisture_preference,
      heat_sensitivity_at_root_base: nebari.heat_sensitivity_at_root_base,
      ultimate_nebari_quality_potential: nebari.ultimate_nebari_quality_potential,
      expected_mature_nebari_form: nebari.expected_mature_nebari_form,
      maintenance_requirements: nebari.maintenance_requirements,
      ageing_notes: nebari.ageing_notes,
      notes_for_future_development: nebari.notes_for_future_development,
    }))
    if (barkChar) saves.push(adminPatch('bark_character', spNo, {
      bark_texture_type: barkChar.bark_texture_type,
      natural_bark_character: barkChar.natural_bark_character,
      development_speed: barkChar.development_speed,
      years_to_corking_onset: barkChar.years_to_corking_onset,
      years_to_mature_character: barkChar.years_to_mature_character,
      climate_influence_notes: barkChar.climate_influence_notes,
      best_techniques_for_species: barkChar.best_techniques_for_species,
      typical_bark_faults: barkChar.typical_bark_faults,
      underlying_causes: barkChar.underlying_causes,
      corrective_strategies: barkChar.corrective_strategies,
      ultimate_bark_quality_potential: barkChar.ultimate_bark_quality_potential,
      expected_mature_bark_form: barkChar.expected_mature_bark_form,
      maintenance_requirements: barkChar.maintenance_requirements,
      ageing_notes: barkChar.ageing_notes,
      notes_for_future_development: barkChar.notes_for_future_development,
    }))
    if (propagation) saves.push(adminPatch('propagation', spNo, {
      seed_availability: propagation.seed_availability,
      seed_collection_timing: propagation.seed_collection_timing,
      seed_pretreatment_required: propagation.seed_pretreatment_required,
      germination_method: propagation.germination_method,
      germination_timeframe: propagation.germination_timeframe,
      cutting_viability: propagation.cutting_viability,
      cutting_method: propagation.cutting_method,
      other_propagation_methods: propagation.other_propagation_methods,
      post_germination_care: propagation.post_germination_care,
      propagation_difficulty_notes: propagation.propagation_difficulty_notes,
    }))
    if (taperMove) saves.push(adminPatch('taper_movement', spNo, {
      natural_taper_tendency: taperMove.natural_taper_tendency,
      trunk_movement_potential: taperMove.trunk_movement_potential,
      best_techniques_for_species: taperMove.best_techniques_for_species,
      notes: taperMove.notes,
    }))
    if (tubestockDev) saves.push(adminPatch('tubestock_development', spNo, {
      establishment_period_weeks: tubestockDev.establishment_period_weeks,
      survival_rate_notes: tubestockDev.survival_rate_notes,
      common_failures: tubestockDev.common_failures,
      tubestock_potting_mix: tubestockDev.tubestock_potting_mix,
      first_pot_size: tubestockDev.first_pot_size,
      potting_on_schedule: tubestockDev.potting_on_schedule,
      initial_potting_timing: tubestockDev.initial_potting_timing,
      watering_frequency: tubestockDev.watering_frequency,
      fertilising_regime: tubestockDev.fertilising_regime,
      recommended_fertiliser: tubestockDev.recommended_fertiliser,
      growth_rate_expected: tubestockDev.growth_rate_expected,
      first_pruning_timing: tubestockDev.first_pruning_timing,
      first_structure_timing: tubestockDev.first_structure_timing,
      root_establishment_notes: tubestockDev.root_establishment_notes,
      nursery_to_training_pot: tubestockDev.nursery_to_training_pot,
      revegetation_planting_notes: tubestockDev.revegetation_planting_notes,
      establishment_in_ground: tubestockDev.establishment_in_ground,
      weed_competition_tolerance: tubestockDev.weed_competition_tolerance,
      irrigation_requirement: tubestockDev.irrigation_requirement,
      species_specific_notes: tubestockDev.species_specific_notes,
      early_wiring_trialled: tubestockDev.early_wiring_trialled || null,
      early_wiring_outcome: tubestockDev.early_wiring_outcome || null,
      early_wiring_trial_notes: tubestockDev.early_wiring_trial_notes,
    }))
    if (seasonal) saves.push(adminPatch('seasonal_maintenance', spNo, {
      spring_maintenance_guide: seasonal.spring_maintenance_guide,
      summer_maintenance_guide: seasonal.summer_maintenance_guide,
      autumn_maintenance_guide: seasonal.autumn_maintenance_guide,
      winter_maintenance_guide: seasonal.winter_maintenance_guide,
      general_maintenance_notes: seasonal.general_maintenance_notes,
      spring_care: seasonal.spring_care,
      summer_care: seasonal.summer_care,
      autumn_care: seasonal.autumn_care,
      winter_care: seasonal.winter_care,
    }))
    if (advanced) saves.push(adminPatch('advanced_expert', spNo, {
      ph_target: advanced.ph_target,
      acquisition_raw_material: advanced.acquisition_raw_material,
      aesthetics_exhibition_philosophy: advanced.aesthetics_exhibition_philosophy,
      advanced_structural_engineering: advanced.advanced_structural_engineering,
      morphology_notes: advanced.morphology_notes,
      cambial_notes: advanced.cambial_notes,
      seasonal_physiology: advanced.seasonal_physiology,
      energy_model: advanced.energy_model,
      backbudding_notes: advanced.backbudding_notes,
      ramification_stages: advanced.ramification_stages,
      root_notes: advanced.root_notes,
      hormonal_model: advanced.hormonal_model,
      needle_control: advanced.needle_control,
      climate_notes: advanced.climate_notes,
      repotting_season_notes: advanced.repotting_season_notes,
      styling_biomechanics: advanced.styling_biomechanics,
      development_years_1_3: advanced.development_years_1_3,
      development_years_4_6: advanced.development_years_4_6,
      development_years_7_8: advanced.development_years_7_8,
      development_years_9_10: advanced.development_years_9_10,
    }))
    if (regional) saves.push(adminPatch('regional_suitability', spNo, {
      tropical_suitability: regional.tropical_suitability,
      tropical_notes: regional.tropical_notes,
      tropical_risk: regional.tropical_risk,
      tropical_training_adjustments: regional.tropical_training_adjustments,
      tropical_soil_modifier: regional.tropical_soil_modifier,
      tropical_watering_modifier: regional.tropical_watering_modifier,
      subtropical_suitability: regional.subtropical_suitability,
      subtropical_notes: regional.subtropical_notes,
      subtropical_risk: regional.subtropical_risk,
      subtropical_training_adjustments: regional.subtropical_training_adjustments,
      subtropical_soil_modifier: regional.subtropical_soil_modifier,
      subtropical_watering_modifier: regional.subtropical_watering_modifier,
      temperate_suitability: regional.temperate_suitability,
      temperate_notes: regional.temperate_notes,
      temperate_risk: regional.temperate_risk,
      temperate_training_adjustments: regional.temperate_training_adjustments,
      temperate_soil_modifier: regional.temperate_soil_modifier,
      temperate_watering_modifier: regional.temperate_watering_modifier,
      cold_suitability: regional.cold_suitability,
      cold_notes: regional.cold_notes,
      cold_risk: regional.cold_risk,
      cold_training_adjustments: regional.cold_training_adjustments,
      cold_soil_modifier: regional.cold_soil_modifier,
      cold_watering_modifier: regional.cold_watering_modifier,
      availability_australia: regional.availability_australia,
      availability_notes: regional.availability_notes,
      nursery_availability: regional.nursery_availability,
      wild_collection_status: regional.wild_collection_status,
    }))
    if (placement) saves.push(adminPatch('placement_matrix', spNo, {
      species: placement.species,
      exposure_full_sun: placement.exposure_full_sun,
      exposure_morning_sun: placement.exposure_morning_sun,
      exposure_dappled_shade: placement.exposure_dappled_shade,
      exposure_full_sun_windy: placement.exposure_full_sun_windy,
      exposure_full_shade: placement.exposure_full_shade,
      exposure_variable_e: placement.exposure_variable_e,
      exposure_variable_f: placement.exposure_variable_f,
      seq_notes: placement.seq_notes,
      national_notes: placement.national_notes,
    }))
    if (toxicity) saves.push(adminPatch('toxicity', spNo, {
      species: toxicity.species,
      toxicity_level: toxicity.toxicity_level,
      toxic_to_humans: toxicity.toxic_to_humans,
      toxic_to_pets: toxicity.toxic_to_pets,
      toxic_to_livestock: toxicity.toxic_to_livestock,
      toxic_parts: toxicity.toxic_parts,
      toxic_principle: toxicity.toxic_principle,
      symptoms: toxicity.symptoms,
      severity_notes: toxicity.severity_notes,
      first_aid_notes: toxicity.first_aid_notes,
    }))
    const results = await Promise.all(saves)
    const errors = results.filter((r: any) => r.error).map((r: any) => r.error.message)
    if (errors.length > 0) {
      setSaveMessage('Error: ' + errors.join(', '))
    } else {
      setSaveMessage('Saved!')
      setTimeout(() => setSaveMessage(null), 2000)
      // The species_completeness trigger recalculates synchronously on the
      // underlying table writes above, so it's already current by now —
      // refetch to keep the badge in sync with the database rather than
      // leaving it showing pre-save state.
      const { data: compData, error: compError } = await supabase
        .from('species_completeness')
        .select('overall_completeness, taxonomy_complete, scoring_complete, care_guide_complete, seasonal_complete, fertilisation_complete, pruning_complete, nebari_complete, regional_complete, tubestock_complete, advanced_complete')
        .eq('sp_no', spNo)
        .single()
      if (!compError) setCompleteness(compData)
    }
    setSaving(false)
  }

  async function generatePDF(reportType: 'basic' | 'advanced') {
    setGeneratingReport(reportType)
    try {
      // Re-fetch fresh from the database rather than trusting component state,
      // which reflects the live form and can include unsaved edits not yet
      // persisted via the Save button. Fixes a confirmed bug (session 26):
      // a generated PDF showed research_status "In Progress" while the live
      // database had "Not Started" for the same species, traced to this
      // function previously closing over the same `species`/`suitability`/etc.
      // state used by the editable form fields above, rather than re-fetching.
      // These local consts shadow the outer state variables of the same name
      // for the rest of this function, so nothing below needed to change.
      const [speciesRes, suitRes, careRes, fertRes, pruneRes, nebRes, seasRes, advRes, regRes, placeRes, toxRes, barkRes, propRes, taperRes, potRes] = await Promise.all([
        supabase.from('species').select('*').eq('sp_no', spNo).single(),
        supabase.from('bonsai_suitability').select('*').eq('sp_no', spNo).single(),
        supabase.from('care_guide').select('*').eq('sp_no', spNo).single(),
        supabase.from('fertilisation').select('*').eq('sp_no', spNo).single(),
        supabase.from('pruning_protocols').select('*').eq('sp_no', spNo).single(),
        supabase.from('nebari_root').select('*').eq('sp_no', spNo).single(),
        supabase.from('seasonal_maintenance').select('*').eq('sp_no', spNo).single(),
        supabase.from('advanced_expert').select('*').eq('sp_no', spNo).single(),
        supabase.from('regional_suitability').select('*').eq('sp_no', spNo).single(),
        supabase.from('placement_matrix').select('*').eq('sp_no', spNo).single(),
        supabase.from('toxicity').select('*').eq('sp_no', spNo).single(),
        supabase.from('bark_character').select('*').eq('sp_no', spNo).single(),
        supabase.from('propagation').select('*').eq('sp_no', spNo).single(),
        supabase.from('taper_movement').select('*').eq('sp_no', spNo).single(),
        supabase.from('pot_style_matching').select('*').eq('sp_no', spNo).single(),
      ])
      const species = speciesRes.data
      const suitability = suitRes.data
      const careGuide = careRes.data
      const fertilisation = fertRes.data
      const pruning = pruneRes.data
      const nebari = nebRes.data
      const seasonal = seasRes.data
      const advanced = advRes.data
      const regional = regRes.data
      const placement = placeRes.data
      const toxicity = toxRes.data
      const bark = barkRes.data
      const propagation = propRes.data
      const taper = taperRes.data
      const potStyle = potRes.data

      if (species?.is_deprecated) {
        alert(`This species record is deprecated -- use sp_no ${species.canonical_sp_no ?? '(see deprecated_note)'} instead. Reports cannot be generated from a deprecated record.`)
        return
      }

      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
      const pageWidth = doc.internal.pageSize.getWidth()
      const margin = 40
      let y = 40

      let logoDataUrl: string | null = null
      try {
        const res = await fetch('/logo.png')
        const blob = await res.blob()
        logoDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve(reader.result as string)
          reader.onerror = reject
          reader.readAsDataURL(blob)
        })
      } catch (e) { console.warn('Logo failed to load', e) }

      const reportLabel = reportType === 'basic' ? 'Species Report' : 'Advanced Species Report'

      if (logoDataUrl) {
        const logoSize = 60
        doc.addImage(logoDataUrl, 'PNG', margin, y, logoSize, logoSize)
        doc.setFontSize(18)
        doc.setFont('helvetica', 'bold')
        doc.text('Bonsai Australis', margin + logoSize + 15, y + 28)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'normal')
        doc.text(reportLabel, margin + logoSize + 15, y + 46)
        y += logoSize + 25
      } else {
        doc.setFontSize(18)
        doc.setFont('helvetica', 'bold')
        doc.text(`Bonsai Australis — ${reportLabel}`, margin, y + 10)
        y += 35
      }

      doc.setDrawColor(180)
      doc.line(margin, y, pageWidth - margin, y)
      y += 20

      doc.setFontSize(16)
      doc.setFont('helvetica', 'bold')
      doc.text(species.species || 'Unnamed Species', margin, y)
      y += 18

      if (species.common_name && species.common_name !== 'Unknown') {
        doc.setFontSize(11)
        doc.setFont('helvetica', 'italic')
        doc.text(species.common_name, margin, y)
        y += 16
      }

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.text(`sp_no: ${spNo}`, margin, y)
      y += 18

      doc.setFontSize(8)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(120, 120, 120)
      const disclaimerLines = doc.splitTextToSize(
        '\u00A9 Bonsai Australis. This information is provided for discussion and research purposes only and does not constitute professional horticultural, arboricultural, or bonsai advice. Always verify against multiple sources before acting.',
        pageWidth - margin * 2
      )
      doc.text(disclaimerLines, margin, y)
      y += 12 * disclaimerLines.length + 10
      doc.setTextColor(0, 0, 0)

      function checkPageBreak(needed: number) {
        if (y + needed > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); y = 40 }
      }

      function addSection(title: string, fields: [string, any][]) {
        checkPageBreak(30)
        doc.setFontSize(13)
        doc.setFont('helvetica', 'bold')
        doc.setFillColor(245, 245, 245)
        doc.rect(margin, y - 12, pageWidth - margin * 2, 18, 'F')
        doc.text(title, margin + 5, y)
        y += 20
        doc.setFontSize(10)
        doc.setFont('helvetica', 'normal')
        fields.forEach(([label, value]) => {
          const formatted = formatVal(value)
          const isEmpty = formatted === '— not set —'
          const labelText = `${label}:`
          // Measure the actual label width instead of assuming it fits in a fixed
          // column - long labels like "Suitability (Final Score) (1 = Poor, 100 =
          // Elite)" were overflowing past the old fixed x=170 value column and
          // overlapping the value text (e.g. "70.24" printing on top of "Elite):").
          const labelWidth = doc.getTextWidth(labelText)
          const valueX = margin + 5 + Math.max(labelWidth + 8, 165)
          // Subtract an extra safety margin here: jsPDF calculates wrapping using its
          // own internal assumed widths for the built-in 'helvetica' font, but doesn't
          // embed that font in the file - actual rendering relies on whatever font each
          // PDF viewer substitutes for it. On long lines, small per-character width
          // differences between viewers can compound enough to push text past the edge
          // even though jsPDF's own math said it would fit. Wrapping noticeably earlier
          // leaves headroom so that drift doesn't reach the true page edge in practice.
          const lines = doc.splitTextToSize(formatted, pageWidth - valueX - margin - 30)
          checkPageBreak(14 * lines.length + 4)
          doc.setTextColor(60, 60, 60)
          doc.text(labelText, margin + 5, y)
          doc.setTextColor(isEmpty ? 180 : 20, isEmpty ? 180 : 20, isEmpty ? 180 : 20)
          doc.text(lines, valueX, y)
          y += 14 * lines.length
        })
        doc.setTextColor(0, 0, 0)
        y += 8
      }

      addSection('Species Info', [
        ['Research Status', species.research_status],
        ['Genus', species.species_genus],
        ['Epithet', species.species_epithet],
        ['Family', species.species_family],
        ['Tree Type', species.tree_type],
        ['Pure Species', species.pure_species],
        ['AU Native', species.australian_native],
        ['Origin', species.species_origin],
        ['Natural Habitat', species.natural_habitat],
        ['Species Notes', species.species_notes],
        ['Quick Notes', species.research_notes],
      ])
      if (suitability) {
        if (reportType === 'basic') {
          addSection('Bonsai Suitability', [
            ['Suitability (Final Score) (1 = Poor, 100 = Elite)', suitability.final_bonsai_score],
            ['Difficulty (0 = Hardest, 100 = Easiest)', suitability.difficulty],
            ['Recommended Styles', suitability.recommended_bonsai_styles],
            ['Tier', suitability.bonsai_tier],
          ])
        } else {
          const confidenceLabel = suitability.needs_verification
            ? 'Provisional / Family Default'
            : (suitability.research_status || 'Verified')
          addSection('Bonsai Suitability Profile', [
            ['Suitability (Final Score) (1 = Poor, 100 = Elite)', suitability.final_bonsai_score],
            ['Difficulty (0 = Hardest, 100 = Easiest)', suitability.difficulty],
            ['Recommended Styles', suitability.recommended_bonsai_styles],
            ['Confidence', confidenceLabel],
            ['Vigor', suitability.vigor],
            ['Vigor Notes', suitability.vigor_notes],
            ['Back Budding Ability', suitability.back_budding_ability],
            ['Back Budding Notes', suitability.back_budding_notes],
            ['Ramification Potential', suitability.ramification_potential],
            ['Ramification Notes', suitability.ramification_notes],
            ['Leaf Reduction Potential', suitability.leaf_reduction_potential],
            ['Leaf Reduction Notes', suitability.leaf_reduction_notes],
            ['Root Tolerance Score', suitability.root_tolerance_score],
            ['Root Tolerance Notes', suitability.root_tolerance_notes],
            ['Wire/Bend Tolerance', suitability.wire_bend_tolerance],
            ['Wire/Bend Notes', suitability.wire_bend_notes],
            ['Nebari Potential', suitability.nebari_potential_score],
            ['Bark Character', suitability.bark_character_score],
            ['Taper & Movement', suitability.taper_movement_score],
            ['Longevity', suitability.longevity_score],
            ['Native Bonus', suitability.native_bonus],
            ['Research Notes (Overall Suitability Assessment)', suitability.research_notes],
            ['Tier', suitability.bonsai_tier],
          ])
        }
        checkPageBreak(14)
        doc.setFontSize(8)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(120, 120, 120)
        doc.text('Note: all suitability ratings are expressed on a scale of 1-100.', margin + 5, y)
        doc.setTextColor(0, 0, 0)
        y += 16
      }
      addSection('Care Guide', [
        ['Growth Season', careGuide?.growth_season],
        ['Growth Season Notes', careGuide?.growth_season_notes],
        ['Growth Plan', careGuide?.growth_plan],
        ['Watering', careGuide?.watering],
        ['Watering Frequency', careGuide?.watering_frequency],
        ['Sun Exposure', careGuide?.sun_exposure],
        ['Light Requirements', careGuide?.light_requirements],
        ['Fertilizing', careGuide?.fertilizing],
        ['Best Fertiliser (AU)', careGuide?.best_fertiliser_australia],
        ['Promote Growth', careGuide?.promote_growth],
        ['Promote Back Budding', careGuide?.promote_back_budding],
        ['Style Options', careGuide?.style_options],
        ['Styling Considerations', careGuide?.styling_considerations],
        ['Technical Training & Styling', careGuide?.technical_training_styling],
        ['Pruning & Refinement', careGuide?.pruning_refinement_protocols],
        ['Wiring', careGuide?.wiring],
        ['Branch Direction After Wiring', careGuide?.branch_direction_after_wiring],
        ['Repotting Guide', careGuide?.repotting_guide],
        ['Best Soil Mix', careGuide?.best_soil_mix],
        ['Pests & Diseases', careGuide?.pests_and_diseases],
        ['Climate Zone', careGuide?.climate_zone],
        ['Watering (Summer)', careGuide?.watering_summer_notes],
        ['Watering (Winter)', careGuide?.watering_winter_notes],
        ['Summer Sun Protection', careGuide?.summer_sun_protection],
        ['Frost Risk', careGuide?.frost_risk],
        ['Min Temp (C)', careGuide?.min_temp_c],
        ['Pruning Season', careGuide?.pruning_season],
        ['Repotting Season', careGuide?.repotting_season],
        ['Repotting Frequency (yrs)', careGuide?.repotting_freq_yrs],
      ])
      addSection('Toxicity', [
        ['Toxicity Level', toxicity?.toxicity_level],
        ['Toxic to Humans', toxicity?.toxic_to_humans],
        ['Toxic to Pets', toxicity?.toxic_to_pets],
        ['Toxic to Livestock', toxicity?.toxic_to_livestock],
        ['Toxic Parts', toxicity?.toxic_parts],
        ['Toxic Principle', toxicity?.toxic_principle],
        ['Symptoms', toxicity?.symptoms],
        ['Severity Notes', toxicity?.severity_notes],
        ['First Aid Notes', toxicity?.first_aid_notes],
        ['Status', toxicity?.research_status],
        ['Notes', toxicity?.research_notes],
      ])

      if (reportType === 'advanced') {
        if (fertilisation) addSection('Fertilisation', [
          ['P Tolerance', fertilisation.p_tolerance],
          ['N Requirement', fertilisation.n_requirement],
          ['Preferred Fertiliser Types', fertilisation.preferred_fertiliser_types],
          ['Avoid Fertilisers', fertilisation.avoid_fertilisers],
          ['Recommended Products', fertilisation.recommended_products],
          ['Notes', fertilisation.notes_schema],
        ])
        if (pruning) addSection('Pruning Protocols', [
          ['Core Rules', pruning.pruning_core_rules],
          ['Structural Pruning Timing', pruning.structural_pruning_timing],
          ['Structural Pruning Method', pruning.structural_pruning_method],
          ['Structural Pruning Limits', pruning.structural_pruning_limits],
          ['Post-Flowering Timing', pruning.post_flowering_pruning_timing],
          ['Post-Flowering Method', pruning.post_flowering_pruning_method],
          ['Maintenance Timing', pruning.maintenance_pruning_timing],
          ['Maintenance Method', pruning.maintenance_pruning_method],
          ['Old Wood Management', pruning.old_wood_management],
          ['Seasonal Timing', pruning.seasonal_timing_seq],
          ['Recommended Techniques', pruning.recommended_techniques],
          ['Common Mistakes', pruning.common_mistakes],
          ['Apical Management', pruning.apical_management_strategy],
          ['Branch Selection Rules', pruning.branch_selection_rules],
          ['Light Penetration Strategy', pruning.light_penetration_strategy],
          ['Refinement Method', pruning.refinement_method],
          ['Notes', pruning.notes],
        ])
        if (nebari) addSection('Nebari and Root', [
          ['Root Architecture Type', nebari.root_architecture_type],
          ['Natural Nebari Form', nebari.natural_nebari_form],
          ['Root Depth Tendency', nebari.root_depth_tendency],
          ['Root Spread Behaviour', nebari.root_spread_behaviour],
          ['Development Speed', nebari.development_speed],
          ['Years to Initial Nebari', nebari.years_to_initial_nebari],
          ['Years to Mature Nebari', nebari.years_to_mature_nebari],
          ['Climate Influence', nebari.climate_influence_seq],
          ['Taproot Removal Tolerance', nebari.taproot_removal_tolerance],
          ['Radial Root Pruning Response', nebari.radial_root_pruning_response],
          ['Root Reduction Tolerance', nebari.root_reduction_tolerance],
          ['Fine Root Production', nebari.fine_root_production],
          ['Root Rot Susceptibility', nebari.root_rot_susceptibility],
          ['Ground Layering Suitability', nebari.ground_layering_suitability],
          ['Tourniquet Method', nebari.tourniquet_method_suitability],
          ['Root Grafting Success Rate', nebari.root_grafting_success_rate],
          ['Nebari Fusion Potential', nebari.nebari_fusion_potential],
          ['Best Techniques', nebari.best_techniques_for_species],
          ['Typical Nebari Faults', nebari.typical_nebari_faults],
          ['Underlying Causes', nebari.underlying_causes],
          ['Corrective Strategies', nebari.corrective_strategies],
          ['Preferred Pot Depth', nebari.preferred_pot_depth],
          ['Preferred Pot Width', nebari.preferred_pot_width],
          ['Surface Substrate Preference', nebari.surface_substrate_preference],
          ['Moisture Preference', nebari.moisture_preference],
          ['Heat Sensitivity at Root Base', nebari.heat_sensitivity_at_root_base],
          ['Ultimate Nebari Quality', nebari.ultimate_nebari_quality_potential],
          ['Expected Mature Nebari Form', nebari.expected_mature_nebari_form],
          ['Maintenance Requirements', nebari.maintenance_requirements],
          ['Ageing Notes', nebari.ageing_notes],
          ['Notes for Future Development', nebari.notes_for_future_development],
        ])
        if (seasonal) addSection('Seasonal Maintenance', [
          ['Spring Guide', seasonal.spring_maintenance_guide],
          ['Summer Guide', seasonal.summer_maintenance_guide],
          ['Autumn Guide', seasonal.autumn_maintenance_guide],
          ['Winter Guide', seasonal.winter_maintenance_guide],
          ['General Notes', seasonal.general_maintenance_notes],
          ['Spring Care', seasonal.spring_care],
          ['Summer Care', seasonal.summer_care],
          ['Autumn Care', seasonal.autumn_care],
          ['Winter Care', seasonal.winter_care],
        ])
        if (advanced) addSection('Advanced and Expert', [
          ['pH Target', advanced.ph_target],
          ['Back Budding Notes', advanced.backbudding_notes],
          ['Ramification Stages', advanced.ramification_stages],
          ['Root Notes', advanced.root_notes],
          ['Hormonal Model', advanced.hormonal_model],
          ['Needle Control', advanced.needle_control],
          ['Climate Notes', advanced.climate_notes],
          ['Repotting Season Notes', advanced.repotting_season_notes],
          ['Styling Biomechanics', advanced.styling_biomechanics],
          ['Morphology Notes', advanced.morphology_notes],
          ['Cambial Notes', advanced.cambial_notes],
          ['Seasonal Physiology', advanced.seasonal_physiology],
          ['Energy Model', advanced.energy_model],
          ['Acquisition Raw Material', advanced.acquisition_raw_material],
          ['Aesthetics & Exhibition', advanced.aesthetics_exhibition_philosophy],
          ['Advanced Structural Engineering', advanced.advanced_structural_engineering],
          ['Development Years 1-3', advanced.development_years_1_3],
          ['Development Years 4-6', advanced.development_years_4_6],
          ['Development Years 7-8', advanced.development_years_7_8],
          ['Development Years 9-10', advanced.development_years_9_10],
        ])
        if (regional) addSection('Regional Suitability', [
          ['Tropical Suitability', regional.tropical_suitability],
          ['Tropical Notes', regional.tropical_notes],
          ['Tropical Risk', regional.tropical_risk],
          ['Tropical Training Adjustments', regional.tropical_training_adjustments],
          ['Tropical Soil Modifier', regional.tropical_soil_modifier],
          ['Tropical Watering Modifier', regional.tropical_watering_modifier],
          ['Subtropical Suitability', regional.subtropical_suitability],
          ['Subtropical Notes', regional.subtropical_notes],
          ['Subtropical Risk', regional.subtropical_risk],
          ['Subtropical Training Adjustments', regional.subtropical_training_adjustments],
          ['Subtropical Soil Modifier', regional.subtropical_soil_modifier],
          ['Subtropical Watering Modifier', regional.subtropical_watering_modifier],
          ['Temperate Suitability', regional.temperate_suitability],
          ['Temperate Notes', regional.temperate_notes],
          ['Temperate Risk', regional.temperate_risk],
          ['Temperate Training Adjustments', regional.temperate_training_adjustments],
          ['Temperate Soil Modifier', regional.temperate_soil_modifier],
          ['Temperate Watering Modifier', regional.temperate_watering_modifier],
          ['Cold Suitability', regional.cold_suitability],
          ['Cold Notes', regional.cold_notes],
          ['Cold Risk', regional.cold_risk],
          ['Cold Training Adjustments', regional.cold_training_adjustments],
          ['Cold Soil Modifier', regional.cold_soil_modifier],
          ['Cold Watering Modifier', regional.cold_watering_modifier],
          ['Availability (Australia)', regional.availability_australia],
          ['Availability Notes', regional.availability_notes],
          ['Nursery Availability', regional.nursery_availability],
          ['Wild Collection Status', regional.wild_collection_status],
        ])
        if (placement) {
          addSection('Placement Matrix', [
            ['Full Sun (A)', placement.exposure_full_sun],
            ['Morning Sun (B)', placement.exposure_morning_sun],
            ['Dappled Shade (C)', placement.exposure_dappled_shade],
            ['Full Sun, Windy (D)', placement.exposure_full_sun_windy],
            ['Full Shade (G)', placement.exposure_full_shade],
            ['Variable, Cold Drainage (E)', placement.exposure_variable_e],
            ['Variable, Sheltered (F)', placement.exposure_variable_f],
            ['SEQ Notes', placement.seq_notes],
            ['National Notes', placement.national_notes],
          ])
          checkPageBreak(80)
          doc.setFontSize(8)
          doc.setFont('helvetica', 'bold')
          doc.setTextColor(100, 100, 100)
          doc.text('Zone reference (each rated Ideal / Tolerable / Unsuitable above):', margin, y)
          y += 12
          doc.setFont('helvetica', 'normal')
          const zoneDefs = [
            ['A', 'Full sun, 8-10hrs — hot westerlies, turbulent gusts'],
            ['B', 'Morning sun, 4-6hrs — gentle airflow, occasional gusts'],
            ['C', 'Dappled shade, 2-4hrs — soft airflow, sheltered'],
            ['D', 'Full sun, 6-8hrs — consistent strong airflow, wind tunnel'],
            ['E', 'Variable, 3-5hrs — cold air drainage, stagnant air (frost pocket)'],
            ['F', 'Variable, 2-6hrs — sheltered, minimal airflow'],
            ['G', 'Full shade, 0-2hrs — still air, high humidity, deep shade'],
          ]
          zoneDefs.forEach(([letter, desc]) => {
            checkPageBreak(11)
            doc.text(`${letter}:  ${desc}`, margin + 5, y)
            y += 11
          })
          doc.setTextColor(0, 0, 0)
          y += 8
        }
        if (bark) addSection('Bark Character', [
          ['Bark Texture Type', bark.bark_texture_type],
          ['Natural Bark Character', bark.natural_bark_character],
          ['Development Speed', bark.development_speed],
          ['Years to Corking Onset', bark.years_to_corking_onset],
          ['Years to Mature Character', bark.years_to_mature_character],
          ['Climate Influence', bark.climate_influence_notes],
          ['Best Techniques', bark.best_techniques_for_species],
          ['Typical Bark Faults', bark.typical_bark_faults],
          ['Underlying Causes', bark.underlying_causes],
          ['Corrective Strategies', bark.corrective_strategies],
          ['Ultimate Bark Quality', bark.ultimate_bark_quality_potential],
          ['Expected Mature Bark Form', bark.expected_mature_bark_form],
          ['Maintenance Requirements', bark.maintenance_requirements],
          ['Ageing Notes', bark.ageing_notes],
          ['Notes for Future Development', bark.notes_for_future_development],
        ])
        if (propagation) addSection('Propagation', [
          ['Seed Availability', propagation.seed_availability],
          ['Seed Collection Timing', propagation.seed_collection_timing],
          ['Seed Pretreatment Required', propagation.seed_pretreatment_required],
          ['Germination Method', propagation.germination_method],
          ['Germination Timeframe', propagation.germination_timeframe],
          ['Cutting Viability', propagation.cutting_viability],
          ['Cutting Method', propagation.cutting_method],
          ['Other Propagation Methods', propagation.other_propagation_methods],
          ['Post-Germination Care', propagation.post_germination_care],
          ['Propagation Difficulty Notes', propagation.propagation_difficulty_notes],
        ])
        if (taper) addSection('Taper and Movement', [
          ['Natural Taper Tendency', taper.natural_taper_tendency],
          ['Trunk Movement Potential', taper.trunk_movement_potential],
          ['Best Techniques', taper.best_techniques_for_species],
          ['Notes', taper.notes],
        ])
        if (potStyle) addSection('Pot and Style Matching', [
          ['Habitat/Geology Type', potStyle.habitat_geology_type],
          ['Recommended Pot Colour', potStyle.recommended_pot_colour],
          ['Recommended Pot Texture', potStyle.recommended_pot_texture],
          ['Recommended Pot Shape', potStyle.recommended_pot_shape],
          ['Recommended Pot Depth', potStyle.recommended_pot_depth],
          ['Glazed or Unglazed', potStyle.glazed_or_unglazed],
          ['Recommended Bonsai Style', potStyle.recommended_bonsai_style],
          ['Style Notes', potStyle.style_notes],
          ['Companion Plants', potStyle.companion_plants],
        ])
      }
      const fileName = (species.species || 'species').replace(/[^a-z0-9]+/gi, '_').toLowerCase()
      doc.save(`${fileName}_${reportType}_report.pdf`)
    } catch (e: any) {
      alert('Error generating report: ' + e.message)
    } finally {
      setGeneratingReport(null)
    }
  }

  // Spotlight report: a short, plain-language "about this tree" PDF for public-facing use
  // (Species of the Week etc). Unlike Basic/Advanced above, this doesn't dump raw fields —
  // it reads like a mini profile, skips anything unset rather than flagging gaps, and is
  // uploaded to Supabase Storage (bucket: spotlight-reports) instead of downloaded locally,
  // since the intent is one static file to link from the public site, not a local copy.
  async function generateSpotlightPDF() {
    setGeneratingReport('spotlight')
    setSpotlightUrl(null)
    try {
      // Same fresh-fetch fix as generatePDF above (session 26) - re-fetch
      // rather than trust component state, which can hold unsaved edits.
      const [speciesRes, suitRes, careRes] = await Promise.all([
        supabase.from('species').select('*').eq('sp_no', spNo).single(),
        supabase.from('bonsai_suitability').select('*').eq('sp_no', spNo).single(),
        supabase.from('care_guide').select('*').eq('sp_no', spNo).single(),
      ])
      const species = speciesRes.data
      const suitability = suitRes.data
      const careGuide = careRes.data

      if (species?.is_deprecated) {
        alert(`This species record is deprecated -- use sp_no ${species.canonical_sp_no ?? '(see deprecated_note)'} instead. Spotlight PDFs cannot be generated from a deprecated record.`)
        return
      }

      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ unit: 'pt', format: 'a4' })
      const pageWidth = doc.internal.pageSize.getWidth()
      const margin = 40
      const contentWidth = pageWidth - margin * 2
      let y = 40

      let logoDataUrl: string | null = null
      try {
        const res = await fetch('/logo.png')
        const blob = await res.blob()
        logoDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve(reader.result as string)
          reader.onerror = reject
          reader.readAsDataURL(blob)
        })
      } catch (e) { console.warn('Logo failed to load', e) }

      if (logoDataUrl) {
        const logoSize = 60
        doc.addImage(logoDataUrl, 'PNG', margin, y, logoSize, logoSize)
        doc.setFontSize(18)
        doc.setFont('helvetica', 'bold')
        doc.text('Bonsai Australis', margin + logoSize + 15, y + 28)
        doc.setFontSize(11)
        doc.setFont('helvetica', 'normal')
        doc.text('Species Spotlight', margin + logoSize + 15, y + 46)
        y += logoSize + 25
      } else {
        doc.setFontSize(18)
        doc.setFont('helvetica', 'bold')
        doc.text('Bonsai Australis — Species Spotlight', margin, y + 10)
        y += 35
      }

      doc.setDrawColor(180)
      doc.line(margin, y, pageWidth - margin, y)
      y += 20

      // Reference photo, if one exists — embedded large, under the header
      if (species.reference_photo) {
        try {
          const res = await fetch(species.reference_photo)
          const blob = await res.blob()
          const rawDataUrl: string = await new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result as string)
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
          const img = new Image()
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = reject
            img.src = rawDataUrl
          })
          const maxPhotoHeight = 220
          const scale = Math.min(contentWidth / img.width, maxPhotoHeight / img.height)
          const w = img.width * scale
          const h = img.height * scale
          // Downscale the actual pixel data via canvas before embedding --
          // jsPDF's addImage draws the source at the given display size but
          // does NOT resample the underlying pixel data, so a high-resolution
          // phone photo was being embedded at full size regardless of how
          // small it appeared on the page. That bloated the finished PDF and,
          // combined with the base64 upload step, could push large-photo
          // spotlight PDFs over the server's request size limit. Render at a
          // fixed, print-reasonable pixel size instead.
          const targetDpi = 150
          const pxWidth = Math.max(1, Math.round((w / 72) * targetDpi))
          const pxHeight = Math.max(1, Math.round((h / 72) * targetDpi))
          const canvas = document.createElement('canvas')
          canvas.width = pxWidth
          canvas.height = pxHeight
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(img, 0, 0, pxWidth, pxHeight)
          const resizedDataUrl = canvas.toDataURL('image/jpeg', 0.82)
          doc.addImage(resizedDataUrl, margin + (contentWidth - w) / 2, y, w, h)
          y += h + 16
        } catch (e) { console.warn('Photo failed to load for spotlight PDF', e) }
      }

      doc.setFontSize(20)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(20, 20, 20)
      doc.text(species.species || 'Unnamed Species', margin, y)
      y += 20

      if (species.common_name && species.common_name !== 'Unknown') {
        doc.setFontSize(13)
        doc.setFont('helvetica', 'italic')
        doc.setTextColor(90, 90, 90)
        doc.text(species.common_name, margin, y)
        y += 18
      }

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(122, 156, 66)
      doc.text(species.australian_native ? 'Australian Native' : 'Not an Australian native', margin, y)
      doc.setTextColor(0, 0, 0)
      y += 24

      function checkPageBreak(needed: number) {
        if (y + needed > doc.internal.pageSize.getHeight() - 50) { doc.addPage(); y = 40 }
      }

      function addHeading(title: string) {
        checkPageBreak(30)
        doc.setFontSize(13)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(63, 82, 40)
        doc.text(title, margin, y)
        y += 6
        doc.setDrawColor(210)
        doc.line(margin, y, margin + 60, y)
        doc.setTextColor(0, 0, 0)
        y += 16
      }

      function addParagraph(text: string) {
        doc.setFontSize(11)
        doc.setFont('helvetica', 'normal')
        const lines = doc.splitTextToSize(sanitizeForPDF(text), contentWidth)
        checkPageBreak(15 * lines.length)
        doc.text(lines, margin, y)
        y += 15 * lines.length + 14
      }

      // "About this tree" — combine whichever narrative fields are actually populated,
      // silently skip anything blank rather than showing "not set" (this is public-facing).
      const aboutParts = [species.species_notes, species.natural_habitat, species.species_origin]
        .filter(p => p && String(p).trim().length > 0)
      if (aboutParts.length > 0) {
        addHeading('About This Tree')
        addParagraph(aboutParts.join(' '))
      }

      // "Growing at a glance" — short bullet lines, only for populated fields
      const glanceItems: [string, any][] = [
        ['Sun', careGuide?.sun_exposure],
        ['Water', careGuide?.watering],
        ['Climate', careGuide?.climate_zone],
        ['Soil', careGuide?.best_soil_mix],
      ].filter(([, v]) => v && String(v).trim().length > 0) as [string, any][]
      if (glanceItems.length > 0) {
        addHeading('Growing at a Glance')
        doc.setFontSize(11)
        glanceItems.forEach(([label, value]) => {
          doc.setFont('helvetica', 'bold')
          const lines = doc.splitTextToSize(`${label}: `, contentWidth)
          checkPageBreak(15)
          doc.text(`${label}:`, margin, y)
          doc.setFont('helvetica', 'normal')
          const valLines = doc.splitTextToSize(sanitizeForPDF(String(value)), contentWidth - 60)
          doc.text(valLines, margin + 60, y)
          y += 15 * valLines.length + 4
        })
        y += 10
      }

      // Suitability, as a plain sentence rather than a score table
      if (suitability?.bonsai_tier) {
        addHeading('Suitability for Bonsai')
        const scoreText = suitability.final_bonsai_score
          ? `Rated ${suitability.bonsai_tier} for bonsai training (score: ${Math.round(suitability.final_bonsai_score)}/100).`
          : `Rated ${suitability.bonsai_tier} for bonsai training.`
        addParagraph(scoreText)
      }

      // Subscribe CTA — sits above the disclaimer, styled to stand out (brand gold),
      // since it's the one line on the page actually meant to prompt an action.
      checkPageBreak(60)
      y += 6
      doc.setDrawColor(217, 160, 43)
      doc.line(margin, y, margin + contentWidth, y)
      y += 18
      doc.setFontSize(11)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(217, 160, 43)
      doc.text('Subscribe for full access', margin, y)
      y += 15
      doc.setFontSize(9.5)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(90, 80, 55)
      const ctaLines = doc.splitTextToSize(
        'Get Advanced Species Reports on demand, full BAMSR suitability breakdowns, and the complete Bonsai Australis species library.',
        contentWidth
      )
      doc.text(ctaLines, margin, y)
      y += 13 * ctaLines.length + 16
      doc.setTextColor(0, 0, 0)

      // Footer disclaimer
      checkPageBreak(40)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'italic')
      doc.setTextColor(120, 120, 120)
      const disclaimerLines = doc.splitTextToSize(
        '\u00A9 Bonsai Australis. This information is provided for general interest and does not constitute professional horticultural, arboricultural, or bonsai advice.',
        contentWidth
      )
      doc.text(disclaimerLines, margin, y)
      doc.setTextColor(0, 0, 0)

      // Upload via service-role API route (session 24) — spotlight-reports no
      // longer has a public/anon storage write policy, so this goes through
      // an authenticated server route instead of the browser's anon client.
      // Sent as raw multipart form data, not base64-encoded JSON — base64
      // inflates payload size by ~33%, which combined with an embedded photo
      // could push the request over the server's size limit (found on
      // Brachychiton rupestris, which has a reference photo attached).
      const fileSlug = (species.species || 'species').replace(/[^a-z0-9]+/gi, '_').toLowerCase()
      const pdfBlob = doc.output('blob')
      const storagePath = `${spNo}_${fileSlug}_spotlight.pdf`
      const uploadFormData = new FormData()
      uploadFormData.append('storagePath', storagePath)
      uploadFormData.append('file', pdfBlob, storagePath)
      const uploadRes = await fetch('/api/spotlight-upload', {
        method: 'POST',
        body: uploadFormData,
      })
      const uploadJson = await uploadRes.json()
      if (!uploadRes.ok) {
        alert('Upload failed: ' + (uploadJson.error || `Request failed (${uploadRes.status})`))
        return
      }
      const publicUrl = uploadJson.publicUrl
      setSpotlightUrl(publicUrl)
      try {
        await navigator.clipboard.writeText(publicUrl)
      } catch {
        // Clipboard write can fail (permissions, browser support) -- not
        // critical, since the link is now shown as a real tappable button
        // below regardless of whether the copy succeeded.
      }
    } catch (e: any) {
      alert('Error generating spotlight report: ' + e.message)
    } finally {
      setGeneratingReport(null)
    }
  }

  if (loading) return <div style={{ padding: '20px', fontSize: '15px', color: '#2b2620' }}>Loading...</div>
  if (error) return <div style={{ padding: '20px', fontSize: '15px', color: '#dc2626' }}>Error: {error}</div>
  if (!species) return <div style={{ padding: '20px', fontSize: '15px', color: '#2b2620' }}>Species not found.</div>

  return (
    <div style={{width:'100%',boxSizing:'border-box',maxWidth:'1500px',margin:'0 auto',padding:'24px 24px 96px',background:'#faf7f1',minHeight:'100vh'}}>
      {species.is_deprecated && (
        <div style={{
          background: '#fee2e2',
          border: '2px solid #dc2626',
          borderRadius: '12px',
          padding: '16px 20px',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}>
          <div>
            <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#991b1b' }}>
              ⚠️ This species record is deprecated
            </p>
            <p style={{ margin: '4px 0 0', fontSize: '14px', color: '#7f1d1d' }}>
              {species.deprecated_note || 'This is a duplicate/superseded record and should not be used or updated independently.'}
            </p>
          </div>
          {species.canonical_sp_no && (
            <Link
              href={`/species/${species.canonical_sp_no}`}
              style={{
                flexShrink: 0,
                background: '#dc2626',
                color: '#fff',
                padding: '10px 18px',
                borderRadius: '8px',
                fontWeight: 700,
                fontSize: '14px',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              Go to sp_no {species.canonical_sp_no} &rarr;
            </Link>
          )}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <Link href="/" style={{color:'#5c7a2a',fontSize:'14px',fontWeight:600,textDecoration:'none'}}>&larr; Back to list</Link>
        <div style={{ display: 'flex', gap: '14px' }}>
          {prevNext.prev && <Link href={`/species/${prevNext.prev}`} style={{color:'#5c7a2a',fontSize:'14px',fontWeight:600,textDecoration:'none'}}>&#8592; Prev</Link>}
          {prevNext.next && <Link href={`/species/${prevNext.next}`} style={{color:'#5c7a2a',fontSize:'14px',fontWeight:600,textDecoration:'none'}}>Next &#8594;</Link>}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '22px' }}>
        <button type="button" onClick={() => generatePDF('basic')} disabled={generatingReport !== null} style={{fontSize:'13px',background:'#3f5228',color:'#fdfaf3',padding:'9px 16px',borderRadius:'8px',border:'none',cursor:'pointer',opacity:generatingReport!==null?0.5:1,fontWeight:600}}>
          {generatingReport === 'basic' ? 'Generating...' : '📄 Basic Report'}
        </button>
        <button type="button" onClick={() => generatePDF('advanced')} disabled={generatingReport !== null} style={{fontSize:'13px',background:'#7a9c42',color:'#1e2b12',padding:'9px 16px',borderRadius:'8px',border:'none',cursor:'pointer',opacity:generatingReport!==null?0.5:1,fontWeight:600}}>
          {generatingReport === 'advanced' ? 'Generating...' : '📄 Advanced Report'}
        </button>
        <button type="button" onClick={() => generateSpotlightPDF()} disabled={generatingReport !== null} style={{fontSize:'13px',background:'#d9a02b',color:'#2b2620',padding:'9px 16px',borderRadius:'8px',border:'none',cursor:'pointer',opacity:generatingReport!==null?0.5:1,fontWeight:600}}>
          {generatingReport === 'spotlight' ? 'Generating...' : '✨ Spotlight PDF'}
        </button>
        <button type="button" onClick={() => setHowToOpen(o => !o)} style={{fontSize:'13px',background:'#5c7a2a',color:'#fdfaf3',padding:'9px 16px',borderRadius:'8px',border:'none',cursor:'pointer',fontWeight:600}}>
          📋 How To Guide
        </button>
      </div>
      {howToOpen && (
        <div style={{background:'#f0f4e8',border:'1px solid #cfdcb0',borderRadius:'10px',padding:'14px 18px',marginTop:'-8px',marginBottom:'22px'}}>
          <p style={{fontSize:'12px',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em',color:'#5c7a2a',margin:'0 0 8px'}}>How To Guide: choose a task</p>
          <div style={{display:'flex',alignItems:'center',gap:'12px',flexWrap:'wrap'}}>
            <select value={howToTask} onChange={e => setHowToTask(e.target.value)} style={{fontSize:'14px',padding:'8px 10px',borderRadius:'8px',border:'1px solid #cfdcb0',background:'#fffefb'}}>
              <option value="all">Full guide (all tasks)</option>
              {ASPECTS.filter(a => !a.topicOnly || howToGuides.includes(a.id)).map(a => <option key={a.id} value={a.id}>{a.title}{howToGuides.includes(a.id) ? ' (full guide)' : ''}</option>)}
            </select>
            <a href={`/api/how-to-sheet/pdf?sp_no=${species?.sp_no}&aspects=${howToTask === 'all' ? ASPECTS.filter(a => !a.topicOnly || howToGuides.includes(a.id)).map(a => a.id).join(',') : howToTask}`} style={{display:'inline-block',fontSize:'13px',background:'#3f5228',color:'#fdfaf3',padding:'9px 16px',borderRadius:'8px',textDecoration:'none',fontWeight:600}}>
              Download PDF
            </a>
          </div>
          <p style={{fontSize:'12px',color:'#777',margin:'8px 0 0'}}>Tasks with no reader-ready content for this species are left out. Can take 10 to 20 seconds.</p>
        </div>
      )}
      {spotlightUrl && (
        // Real anchor tag, not a JS-triggered window.open() -- an auto-opened
        // tab can get silently blocked on iOS Safari once enough time has
        // passed since the original button tap (which it has, after the PDF
        // generation + upload awaits complete). A genuine <a> the user taps
        // themselves isn't subject to that popup-blocking behaviour, and its
        // text/URL is properly selectable, unlike a native alert() box.
        <div style={{display:'flex',alignItems:'center',gap:'10px',flexWrap:'wrap',background:'#fdf6e3',border:'1px solid #d9a02b',borderRadius:'8px',padding:'10px 14px',marginTop:'-12px',marginBottom:'22px',fontSize:'13px'}}>
          <span>✅ Spotlight PDF ready:</span>
          <a href={spotlightUrl} target="_blank" rel="noopener noreferrer" style={{color:'#2b6cb0',fontWeight:600,textDecoration:'underline'}}>Open PDF</a>
          <button type="button" onClick={() => navigator.clipboard.writeText(spotlightUrl).catch(() => {})} style={{fontSize:'12px',background:'#fff',border:'1px solid #d9a02b',borderRadius:'6px',padding:'4px 10px',cursor:'pointer'}}>Copy link</button>
          <button type="button" onClick={() => setSpotlightUrl(null)} style={{fontSize:'12px',background:'none',border:'none',color:'#8a7550',cursor:'pointer',marginLeft:'auto'}}>Dismiss</button>
        </div>
      )}
      {collectionTrees.length > 0 && (
        <div style={{background:'#f0f4e8',border:'1px solid #cfdcb0',borderRadius:'10px',padding:'14px 18px',marginBottom:'22px'}}>
          <p style={{fontSize:'12px',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em',color:'#5c7a2a',margin:'0 0 8px'}}>
            In Your Collection ({collectionTrees.length})
          </p>
          <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
            {collectionTrees.map(t => (
              <a key={t.collection_id} href={`/collection/${t.collection_id}`} style={{display:'flex',alignItems:'center',gap:'8px',background:'#fffefb',border:'1px solid #e2dac2',borderRadius:'8px',padding:'6px 12px',textDecoration:'none',color:'#2b2620',fontSize:'13px',fontWeight:600}}>
                {t.image_url && <img src={t.image_url} alt="" style={{width:'28px',height:'28px',objectFit:'cover',borderRadius:'4px'}} />}
                {t.display_name || t.tree_name || 'Unnamed Tree'}
                {t.variant_sp_no && <span style={{fontSize:'11px',fontWeight:500,color:'#9ca3af'}}>variant</span>}
              </a>
            ))}
          </div>
        </div>
      )}
      <h1 style={{fontSize:'32px',fontWeight:700,color:'#2b2620',letterSpacing:'-0.01em'}}>{species.species}</h1>
      <p style={{fontSize:'14px',color:'#a89e7a',marginBottom:'20px'}}>sp_no: {species.sp_no}</p>
      <SpeciesPhotoField
        value={species.reference_photo || ''}
        onChange={v => updateSpecies('reference_photo', v)}
        attribution={species.reference_photo_attribution || ''}
        onAttributionChange={v => updateSpecies('reference_photo_attribution', v)}
      />
      <div style={{marginBottom:'20px'}}>
        <label style={{display:'block',fontSize:'13px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'#8a7f5f',marginBottom:'6px'}}>Quick Notes</label>
        <textarea value={species.research_notes || ''} onChange={(e) => updateSpecies('research_notes', e.target.value)} style={{width:'100%',boxSizing:'border-box',minHeight:'110px',border:'1.5px solid #e2dac2',borderRadius:'10px',padding:'14px 16px',fontSize:'17px',lineHeight:1.65,fontFamily:'inherit',color:'#2b2620',background:'#fffefb',resize:'vertical',outline:'none'}} rows={4} placeholder="Voice-to-text notes go here..." />
      </div>
      {tubestockInv.length > 0 && (
        <div style={{background:'#f3efe2',border:'1px solid #ded4bd',borderRadius:'10px',padding:'14px 18px',marginBottom:'18px'}}>
          <p style={{fontSize:'12px',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.06em',color:'#8a7f5f',margin:'0 0 8px'}}>
            In Your Tubestock ({tubestockInv.length})
          </p>
          <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
            {tubestockInv.map((t: any) => (
              <a key={t.id} href={`/tubestock-admin?id=${t.id}`} style={{display:'block',background:'#fffefb',border:'1px solid #e2dac2',borderRadius:'8px',padding:'6px 12px',textDecoration:'none',color:'#2b2620',fontSize:'13px',fontWeight:600}}>
                {t.tubestock_number || `Batch #${t.id}`}
                <span style={{fontWeight:400,color:'#8a7f5f',marginLeft:'6px'}}>
                  Qty {t.quantity} &middot; {t.status}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
      <Section title="Species Info">
        <div>
          <label style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',fontSize:'13px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'#8a7f5f',marginBottom:'6px'}}>
            <span>Research status</span>
            <span style={{textTransform:'none',letterSpacing:'normal',fontWeight:400}}>
              {completeness?.overall_completeness ?? '—'}% fields populated
            </span>
          </label>
          <select value={species.research_status || "Not Started"} onChange={e => updateSpecies("research_status", e.target.value)} style={{width:'100%',border:'1.5px solid #e2dac2',borderRadius:'10px',padding:'12px 16px',fontSize:'17px',color:'#2b2620',background:'#fffefb',outline:'none'}}>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Provisional">Provisional</option>
            <option value="Verified">Verified</option>
            <option value="Complete">Complete</option>
            <option value="Researched - No Data Found">Researched - No Data Found</option>
            <option value="Data Gaps (See Below)">Data Gaps (See Below)</option>
          </select>
        </div>
        <Field label="Species name" value={species.species} onChange={v => updateSpecies('species', v)} />
        <Field label="Common name" value={species.common_name} onChange={v => updateSpecies('common_name', v)} />
        <div style={{ display: 'flex', gap: '10px' }}>
          <div style={{ flex: 1 }}><Field label="Genus" value={species.species_genus} onChange={v => updateSpecies('species_genus', v)} /></div>
          <div style={{ flex: 1 }}><Field label="Epithet" value={species.species_epithet} onChange={v => updateSpecies('species_epithet', v)} /></div>
        </div>
        <Field label="Family" value={species.species_family} onChange={v => updateSpecies('species_family', v)} />
        <Field label="Tree type" value={species.tree_type} onChange={v => updateSpecies('tree_type', v)} />
        <div style={{ display: 'flex', gap: '20px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#2b2620' }}>
            <input type="checkbox" checked={species.pure_species || false} onChange={e => updateSpecies('pure_species', e.target.checked)} style={{ width: '18px', height: '18px' }} />
            Pure species
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#2b2620' }}>
            <input type="checkbox" checked={species.australian_native || false} onChange={e => updateSpecies('australian_native', e.target.checked)} style={{ width: '18px', height: '18px' }} />
            AU Native
          </label>
        </div>
        <div style={{ background: species.review_status === 'needs_review' ? '#fffbeb' : 'transparent', border: species.review_status === 'needs_review' ? '1px solid #fde68a' : 'none', borderRadius: '10px', padding: species.review_status === 'needs_review' ? '12px 14px' : '0', marginTop: '4px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', color: '#2b2620', marginBottom: species.review_status === 'needs_review' ? '10px' : '0' }}>
            <input
              type="checkbox"
              checked={species.review_status === 'needs_review'}
              onChange={e => updateSpecies('review_status', e.target.checked ? 'needs_review' : 'confirmed')}
              style={{ width: '18px', height: '18px' }}
            />
            Flag for review
          </label>
          {species.review_status === 'needs_review' && (
            <Field label="Review notes" value={species.review_notes} onChange={v => updateSpecies('review_notes', v)} type="textarea" />
          )}
        </div>
        <Field label="Origin" value={species.species_origin} onChange={v => updateSpecies('species_origin', v)} />
        <Field label="Natural habitat" value={species.natural_habitat} onChange={v => updateSpecies('natural_habitat', v)} />
        <Field label="Species notes" value={species.species_notes} onChange={v => updateSpecies('species_notes', v)} type="textarea" />
      </Section>
      {suitability && (
        <Section title="Bonsai Suitability">
          <Field label="Suitability (Final Score) (1 = Poor, 100 = Elite)" value={suitability.final_bonsai_score} onChange={v => updateSuitability('final_bonsai_score', v)} />
          <Field label="Difficulty (0 = Hardest, 100 = Easiest)" value={suitability.difficulty} onChange={v => updateSuitability('difficulty', v)} />
          <Field label="Tier (Unsuitable / Project / Strong / Excellent)" value={suitability.bonsai_tier} onChange={v => updateSuitability('bonsai_tier', v)} />
          <Field label="Recommended styles" value={suitability.recommended_bonsai_styles} onChange={v => updateSuitability('recommended_bonsai_styles', v)} type="textarea" />
          <Field label="Vigor" value={suitability.vigor} onChange={v => updateSuitability('vigor', v)} />
          <Field label="Vigor notes" value={suitability.vigor_notes} onChange={v => updateSuitability('vigor_notes', v)} type="textarea" />
          <Field label="Back budding ability" value={suitability.back_budding_ability} onChange={v => updateSuitability('back_budding_ability', v)} />
          <Field label="Back budding notes" value={suitability.back_budding_notes} onChange={v => updateSuitability('back_budding_notes', v)} type="textarea" />
          <Field label="Ramification potential" value={suitability.ramification_potential} onChange={v => updateSuitability('ramification_potential', v)} />
          <Field label="Ramification notes" value={suitability.ramification_notes} onChange={v => updateSuitability('ramification_notes', v)} type="textarea" />
          <Field label="Leaf reduction potential" value={suitability.leaf_reduction_potential} onChange={v => updateSuitability('leaf_reduction_potential', v)} />
          <Field label="Leaf reduction notes" value={suitability.leaf_reduction_notes} onChange={v => updateSuitability('leaf_reduction_notes', v)} type="textarea" />
          <Field label="Root tolerance score" value={suitability.root_tolerance_score} onChange={v => updateSuitability('root_tolerance_score', v)} />
          <Field label="Root tolerance notes" value={suitability.root_tolerance_notes} onChange={v => updateSuitability('root_tolerance_notes', v)} type="textarea" />
          <Field label="Wire/bend tolerance" value={suitability.wire_bend_tolerance} onChange={v => updateSuitability('wire_bend_tolerance', v)} />
          <Field label="Wire/bend notes" value={suitability.wire_bend_notes} onChange={v => updateSuitability('wire_bend_notes', v)} type="textarea" />
          <Field label="Nebari potential score" value={suitability.nebari_potential_score} onChange={v => updateSuitability('nebari_potential_score', v)} />
          <Field label="Bark character score" value={suitability.bark_character_score} onChange={v => updateSuitability('bark_character_score', v)} />
          <Field label="Taper & movement score" value={suitability.taper_movement_score} onChange={v => updateSuitability('taper_movement_score', v)} />
          <Field label="Longevity score" value={suitability.longevity_score} onChange={v => updateSuitability('longevity_score', v)} />
          <Field label="Native bonus (0-5)" value={suitability.native_bonus} onChange={v => updateSuitability('native_bonus', v)} />
          <Field label="Research notes (overall suitability assessment)" value={suitability.research_notes} onChange={v => updateSuitability('research_notes', v)} type="textarea" />
        </Section>
      )}
      {careGuide && (
        <Section title="Care Guide">
          <Field label="Growth season" value={careGuide.growth_season} onChange={v => updateCareGuide('growth_season', v)} type="textarea" />
          <Field label="Growth season notes" value={careGuide.growth_season_notes} onChange={v => updateCareGuide('growth_season_notes', v)} type="textarea" />
          <Field label="Growth plan" value={careGuide.growth_plan} onChange={v => updateCareGuide('growth_plan', v)} type="textarea" />
          <Field label="Watering" value={careGuide.watering} onChange={v => updateCareGuide('watering', v)} type="textarea" />
          <Field label="Watering frequency" value={careGuide.watering_frequency} onChange={v => updateCareGuide('watering_frequency', v)} type="textarea" />
          <Field label="Sun exposure" value={careGuide.sun_exposure} onChange={v => updateCareGuide('sun_exposure', v)} type="textarea" />
          <Field label="Light requirements" value={careGuide.light_requirements} onChange={v => updateCareGuide('light_requirements', v)} type="textarea" />
          <Field label="Fertilizing" value={careGuide.fertilizing} onChange={v => updateCareGuide('fertilizing', v)} type="textarea" />
          <Field label="Best fertiliser (Australia)" value={careGuide.best_fertiliser_australia} onChange={v => updateCareGuide('best_fertiliser_australia', v)} type="textarea" />
          <Field label="Promote growth" value={careGuide.promote_growth} onChange={v => updateCareGuide('promote_growth', v)} type="textarea" />
          <Field label="Promote back budding" value={careGuide.promote_back_budding} onChange={v => updateCareGuide('promote_back_budding', v)} type="textarea" />
          <Field label="Style options" value={careGuide.style_options} onChange={v => updateCareGuide('style_options', v)} type="textarea" />
          <Field label="Styling considerations" value={careGuide.styling_considerations} onChange={v => updateCareGuide('styling_considerations', v)} type="textarea" />
          <Field label="Technical training & styling" value={careGuide.technical_training_styling} onChange={v => updateCareGuide('technical_training_styling', v)} type="textarea" />
          <Field label="Pruning & refinement protocols" value={careGuide.pruning_refinement_protocols} onChange={v => updateCareGuide('pruning_refinement_protocols', v)} type="textarea" />
          <Field label="Wiring" value={careGuide.wiring} onChange={v => updateCareGuide('wiring', v)} type="textarea" />
          <Field label="Branch direction after wiring" value={careGuide.branch_direction_after_wiring} onChange={v => updateCareGuide('branch_direction_after_wiring', v)} type="textarea" />
          <Field label="Repotting guide" value={careGuide.repotting_guide} onChange={v => updateCareGuide('repotting_guide', v)} type="textarea" />
          <Field label="Best soil mix" value={careGuide.best_soil_mix} onChange={v => updateCareGuide('best_soil_mix', v)} type="textarea" />
          <Field label="Pests & diseases" value={careGuide.pests_and_diseases} onChange={v => updateCareGuide('pests_and_diseases', v)} type="textarea" />
          <Field label="Climate zone" value={careGuide.climate_zone} onChange={v => updateCareGuide('climate_zone', v)} type="textarea" />
          <Field label="Watering (summer)" value={careGuide.watering_summer_notes} onChange={v => updateCareGuide('watering_summer_notes', v)} type="textarea" />
          <Field label="Watering (winter)" value={careGuide.watering_winter_notes} onChange={v => updateCareGuide('watering_winter_notes', v)} type="textarea" />
          <Field label="Summer sun protection" value={careGuide.summer_sun_protection} onChange={v => updateCareGuide('summer_sun_protection', v)} type="textarea" />
          <Field label="Frost risk" value={careGuide.frost_risk} onChange={v => updateCareGuide('frost_risk', v)} type="textarea" />
          <Field label="Min temp (C)" value={careGuide.min_temp_c} onChange={v => updateCareGuide('min_temp_c', v)} />
          <Field label="Pruning season" value={careGuide.pruning_season} onChange={v => updateCareGuide('pruning_season', v)} type="textarea" />
          <Field label="Repotting season" value={careGuide.repotting_season} onChange={v => updateCareGuide('repotting_season', v)} type="textarea" />
          <Field label="Repotting frequency (yrs)" value={careGuide.repotting_freq_yrs} onChange={v => updateCareGuide('repotting_freq_yrs', v)} />
        </Section>
      )}
      {fertilisation && (
        <Section title="Fertilisation">
          <Field label="P tolerance" value={fertilisation.p_tolerance} onChange={v => updateFertilisation('p_tolerance', v)} type="textarea" />
          <Field label="N requirement" value={fertilisation.n_requirement} onChange={v => updateFertilisation('n_requirement', v)} type="textarea" />
          <Field label="Preferred fertiliser types" value={fertilisation.preferred_fertiliser_types} onChange={v => updateFertilisation('preferred_fertiliser_types', v)} type="textarea" />
          <Field label="Avoid fertilisers" value={fertilisation.avoid_fertilisers} onChange={v => updateFertilisation('avoid_fertilisers', v)} type="textarea" />
          <Field label="Recommended products" value={fertilisation.recommended_products} onChange={v => updateFertilisation('recommended_products', v)} type="textarea" />
          <Field label="Notes" value={fertilisation.notes_schema} onChange={v => updateFertilisation('notes_schema', v)} type="textarea" />
        </Section>
      )}
      {tubestockDev && (
        <Section title="Tubestock Development">
          <Field label="Establishment period (weeks)" value={tubestockDev.establishment_period_weeks} onChange={v => updateTubestockDev('establishment_period_weeks', v)} />
          <Field label="Survival rate notes" value={tubestockDev.survival_rate_notes} onChange={v => updateTubestockDev('survival_rate_notes', v)} type="textarea" />
          <Field label="Common failures" value={tubestockDev.common_failures} onChange={v => updateTubestockDev('common_failures', v)} type="textarea" />
          <Field label="Tubestock potting mix" value={tubestockDev.tubestock_potting_mix} onChange={v => updateTubestockDev('tubestock_potting_mix', v)} type="textarea" />
          <Field label="First pot size" value={tubestockDev.first_pot_size} onChange={v => updateTubestockDev('first_pot_size', v)} type="textarea" />
          <Field label="Potting-on schedule" value={tubestockDev.potting_on_schedule} onChange={v => updateTubestockDev('potting_on_schedule', v)} type="textarea" />
          <Field label="Initial potting timing" value={tubestockDev.initial_potting_timing} onChange={v => updateTubestockDev('initial_potting_timing', v)} type="textarea" />
          <Field label="Watering frequency" value={tubestockDev.watering_frequency} onChange={v => updateTubestockDev('watering_frequency', v)} type="textarea" />
          <Field label="Fertilising regime" value={tubestockDev.fertilising_regime} onChange={v => updateTubestockDev('fertilising_regime', v)} type="textarea" />
          <Field label="Recommended fertiliser" value={tubestockDev.recommended_fertiliser} onChange={v => updateTubestockDev('recommended_fertiliser', v)} type="textarea" />
          <Field label="Growth rate expected" value={tubestockDev.growth_rate_expected} onChange={v => updateTubestockDev('growth_rate_expected', v)} type="textarea" />
          <Field label="First pruning timing" value={tubestockDev.first_pruning_timing} onChange={v => updateTubestockDev('first_pruning_timing', v)} type="textarea" />
          <Field label="First structure timing" value={tubestockDev.first_structure_timing} onChange={v => updateTubestockDev('first_structure_timing', v)} type="textarea" />
          <Field label="Root establishment notes" value={tubestockDev.root_establishment_notes} onChange={v => updateTubestockDev('root_establishment_notes', v)} type="textarea" />
          <Field label="Nursery to training pot" value={tubestockDev.nursery_to_training_pot} onChange={v => updateTubestockDev('nursery_to_training_pot', v)} type="textarea" />
          <Field label="Revegetation planting notes" value={tubestockDev.revegetation_planting_notes} onChange={v => updateTubestockDev('revegetation_planting_notes', v)} type="textarea" />
          <Field label="Establishment in ground" value={tubestockDev.establishment_in_ground} onChange={v => updateTubestockDev('establishment_in_ground', v)} type="textarea" />
          <Field label="Weed competition tolerance" value={tubestockDev.weed_competition_tolerance} onChange={v => updateTubestockDev('weed_competition_tolerance', v)} type="textarea" />
          <Field label="Irrigation requirement" value={tubestockDev.irrigation_requirement} onChange={v => updateTubestockDev('irrigation_requirement', v)} type="textarea" />
          <Field label="Species-specific notes" value={tubestockDev.species_specific_notes} onChange={v => updateTubestockDev('species_specific_notes', v)} type="textarea" />
        </Section>
      )}
      {tubestockDev && (
        <Section title="Early Wiring Trial">
          <div>
            <label style={{display:'block',fontSize:'13px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'#8a7f5f',marginBottom:'6px'}}>Early wiring trialled?</label>
            <select value={tubestockDev.early_wiring_trialled || ''} onChange={e => updateTubestockDev('early_wiring_trialled', e.target.value || null)} style={{width:'100%',border:'1.5px solid #e2dac2',borderRadius:'10px',padding:'12px 16px',fontSize:'17px',color:'#2b2620',background:'#fffefb',outline:'none'}}>
              <option value="">Not recorded</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
          <div>
            <label style={{display:'block',fontSize:'13px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'#8a7f5f',marginBottom:'6px'}}>Outcome</label>
            <select value={tubestockDev.early_wiring_outcome || ''} onChange={e => updateTubestockDev('early_wiring_outcome', e.target.value || null)} style={{width:'100%',border:'1.5px solid #e2dac2',borderRadius:'10px',padding:'12px 16px',fontSize:'17px',color:'#2b2620',background:'#fffefb',outline:'none'}}>
              <option value="">Not recorded</option>
              <option value="Successful">Successful</option>
              <option value="Partly successful">Partly successful</option>
              <option value="Unsuccessful">Unsuccessful</option>
              <option value="Died">Died</option>
              <option value="Too early to tell">Too early to tell</option>
            </select>
          </div>
          <Field label="Trial notes" value={tubestockDev.early_wiring_trial_notes} onChange={v => updateTubestockDev('early_wiring_trial_notes', v)} type="textarea" hint="Age or size when wired, what you did, what happened" />
        </Section>
      )}
      {pruning && (
        <Section title="Pruning Protocols">
          <Field label="Core rules" value={pruning.pruning_core_rules} onChange={v => updatePruning('pruning_core_rules', v)} type="textarea" />
          <Field label="Structural pruning timing" value={pruning.structural_pruning_timing} onChange={v => updatePruning('structural_pruning_timing', v)} type="textarea" />
          <Field label="Structural pruning method" value={pruning.structural_pruning_method} onChange={v => updatePruning('structural_pruning_method', v)} type="textarea" />
          <Field label="Structural pruning limits" value={pruning.structural_pruning_limits} onChange={v => updatePruning('structural_pruning_limits', v)} type="textarea" />
          <Field label="Post-flowering pruning timing" value={pruning.post_flowering_pruning_timing} onChange={v => updatePruning('post_flowering_pruning_timing', v)} type="textarea" />
          <Field label="Post-flowering pruning method" value={pruning.post_flowering_pruning_method} onChange={v => updatePruning('post_flowering_pruning_method', v)} type="textarea" />
          <Field label="Maintenance pruning timing" value={pruning.maintenance_pruning_timing} onChange={v => updatePruning('maintenance_pruning_timing', v)} type="textarea" />
          <Field label="Maintenance pruning method" value={pruning.maintenance_pruning_method} onChange={v => updatePruning('maintenance_pruning_method', v)} type="textarea" />
          <Field label="Old wood management" value={pruning.old_wood_management} onChange={v => updatePruning('old_wood_management', v)} type="textarea" />
          <Field label="Seasonal timing" value={pruning.seasonal_timing_seq} onChange={v => updatePruning('seasonal_timing_seq', v)} type="textarea" />
          <Field label="Recommended techniques" value={pruning.recommended_techniques} onChange={v => updatePruning('recommended_techniques', v)} type="textarea" />
          <Field label="Common mistakes" value={pruning.common_mistakes} onChange={v => updatePruning('common_mistakes', v)} type="textarea" />
          <Field label="Apical management" value={pruning.apical_management_strategy} onChange={v => updatePruning('apical_management_strategy', v)} type="textarea" />
          <Field label="Branch selection rules" value={pruning.branch_selection_rules} onChange={v => updatePruning('branch_selection_rules', v)} type="textarea" />
          <Field label="Light penetration strategy" value={pruning.light_penetration_strategy} onChange={v => updatePruning('light_penetration_strategy', v)} type="textarea" />
          <Field label="Refinement method" value={pruning.refinement_method} onChange={v => updatePruning('refinement_method', v)} type="textarea" />
          <Field label="Notes" value={pruning.notes} onChange={v => updatePruning('notes', v)} type="textarea" />
        </Section>
      )}
      {nebari && (
        <Section title="Nebari and Root">
          <Field label="Root architecture type" value={nebari.root_architecture_type} onChange={v => updateNebari('root_architecture_type', v)} type="textarea" />
          <Field label="Natural nebari form" value={nebari.natural_nebari_form} onChange={v => updateNebari('natural_nebari_form', v)} type="textarea" />
          <Field label="Root depth tendency" value={nebari.root_depth_tendency} onChange={v => updateNebari('root_depth_tendency', v)} type="textarea" />
          <Field label="Root spread behaviour" value={nebari.root_spread_behaviour} onChange={v => updateNebari('root_spread_behaviour', v)} type="textarea" />
          <Field label="Development speed" value={nebari.development_speed} onChange={v => updateNebari('development_speed', v)} type="textarea" />
          <Field label="Years to initial nebari" value={nebari.years_to_initial_nebari} onChange={v => updateNebari('years_to_initial_nebari', v)} />
          <Field label="Years to mature nebari" value={nebari.years_to_mature_nebari} onChange={v => updateNebari('years_to_mature_nebari', v)} />
          <Field label="Climate influence" value={nebari.climate_influence_seq} onChange={v => updateNebari('climate_influence_seq', v)} type="textarea" />
          <Field label="Taproot removal tolerance" value={nebari.taproot_removal_tolerance} onChange={v => updateNebari('taproot_removal_tolerance', v)} type="textarea" />
          <Field label="Radial root pruning response" value={nebari.radial_root_pruning_response} onChange={v => updateNebari('radial_root_pruning_response', v)} type="textarea" />
          <Field label="Root reduction tolerance" value={nebari.root_reduction_tolerance} onChange={v => updateNebari('root_reduction_tolerance', v)} type="textarea" />
          <Field label="Fine root production" value={nebari.fine_root_production} onChange={v => updateNebari('fine_root_production', v)} type="textarea" />
          <Field label="Root rot susceptibility" value={nebari.root_rot_susceptibility} onChange={v => updateNebari('root_rot_susceptibility', v)} type="textarea" />
          <Field label="Ground layering suitability" value={nebari.ground_layering_suitability} onChange={v => updateNebari('ground_layering_suitability', v)} type="textarea" />
          <Field label="Tourniquet method suitability" value={nebari.tourniquet_method_suitability} onChange={v => updateNebari('tourniquet_method_suitability', v)} type="textarea" />
          <Field label="Root grafting success rate" value={nebari.root_grafting_success_rate} onChange={v => updateNebari('root_grafting_success_rate', v)} type="textarea" />
          <Field label="Nebari fusion potential" value={nebari.nebari_fusion_potential} onChange={v => updateNebari('nebari_fusion_potential', v)} type="textarea" />
          <Field label="Best techniques" value={nebari.best_techniques_for_species} onChange={v => updateNebari('best_techniques_for_species', v)} type="textarea" />
          <Field label="Typical nebari faults" value={nebari.typical_nebari_faults} onChange={v => updateNebari('typical_nebari_faults', v)} type="textarea" />
          <Field label="Underlying causes" value={nebari.underlying_causes} onChange={v => updateNebari('underlying_causes', v)} type="textarea" />
          <Field label="Corrective strategies" value={nebari.corrective_strategies} onChange={v => updateNebari('corrective_strategies', v)} type="textarea" />
          <Field label="Preferred pot depth" value={nebari.preferred_pot_depth} onChange={v => updateNebari('preferred_pot_depth', v)} />
          <Field label="Preferred pot width" value={nebari.preferred_pot_width} onChange={v => updateNebari('preferred_pot_width', v)} />
          <Field label="Surface substrate preference" value={nebari.surface_substrate_preference} onChange={v => updateNebari('surface_substrate_preference', v)} type="textarea" />
          <Field label="Moisture preference" value={nebari.moisture_preference} onChange={v => updateNebari('moisture_preference', v)} type="textarea" />
          <Field label="Heat sensitivity at root base" value={nebari.heat_sensitivity_at_root_base} onChange={v => updateNebari('heat_sensitivity_at_root_base', v)} type="textarea" />
          <Field label="Ultimate nebari quality potential" value={nebari.ultimate_nebari_quality_potential} onChange={v => updateNebari('ultimate_nebari_quality_potential', v)} type="textarea" />
          <Field label="Expected mature nebari form" value={nebari.expected_mature_nebari_form} onChange={v => updateNebari('expected_mature_nebari_form', v)} type="textarea" />
          <Field label="Maintenance requirements" value={nebari.maintenance_requirements} onChange={v => updateNebari('maintenance_requirements', v)} type="textarea" />
          <Field label="Ageing notes" value={nebari.ageing_notes} onChange={v => updateNebari('ageing_notes', v)} type="textarea" />
          <Field label="Notes for future development" value={nebari.notes_for_future_development} onChange={v => updateNebari('notes_for_future_development', v)} type="textarea" />
        </Section>
      )}
      {barkChar && (
        <Section title="Bark Character">
          <Field label="Bark texture type" value={barkChar.bark_texture_type} onChange={v => updateBarkChar('bark_texture_type', v)} />
          <Field label="Natural bark character" value={barkChar.natural_bark_character} onChange={v => updateBarkChar('natural_bark_character', v)} type="textarea" />
          <Field label="Development speed" value={barkChar.development_speed} onChange={v => updateBarkChar('development_speed', v)} />
          <Field label="Years to corking onset" value={barkChar.years_to_corking_onset} onChange={v => updateBarkChar('years_to_corking_onset', v)} />
          <Field label="Years to mature character" value={barkChar.years_to_mature_character} onChange={v => updateBarkChar('years_to_mature_character', v)} />
          <Field label="Climate influence notes" value={barkChar.climate_influence_notes} onChange={v => updateBarkChar('climate_influence_notes', v)} type="textarea" />
          <Field label="Best techniques" value={barkChar.best_techniques_for_species} onChange={v => updateBarkChar('best_techniques_for_species', v)} type="textarea" />
          <Field label="Typical bark faults" value={barkChar.typical_bark_faults} onChange={v => updateBarkChar('typical_bark_faults', v)} type="textarea" />
          <Field label="Underlying causes" value={barkChar.underlying_causes} onChange={v => updateBarkChar('underlying_causes', v)} type="textarea" />
          <Field label="Corrective strategies" value={barkChar.corrective_strategies} onChange={v => updateBarkChar('corrective_strategies', v)} type="textarea" />
          <Field label="Ultimate bark quality potential" value={barkChar.ultimate_bark_quality_potential} onChange={v => updateBarkChar('ultimate_bark_quality_potential', v)} />
          <Field label="Expected mature bark form" value={barkChar.expected_mature_bark_form} onChange={v => updateBarkChar('expected_mature_bark_form', v)} type="textarea" />
          <Field label="Maintenance requirements" value={barkChar.maintenance_requirements} onChange={v => updateBarkChar('maintenance_requirements', v)} type="textarea" />
          <Field label="Ageing notes" value={barkChar.ageing_notes} onChange={v => updateBarkChar('ageing_notes', v)} type="textarea" />
          <Field label="Notes for future development" value={barkChar.notes_for_future_development} onChange={v => updateBarkChar('notes_for_future_development', v)} type="textarea" />
        </Section>
      )}
      {propagation && (
        <Section title="Propagation">
          <Field label="Seed availability" value={propagation.seed_availability} onChange={v => updatePropagation('seed_availability', v)} type="textarea" />
          <Field label="Seed collection timing" value={propagation.seed_collection_timing} onChange={v => updatePropagation('seed_collection_timing', v)} type="textarea" />
          <Field label="Seed pretreatment required" value={propagation.seed_pretreatment_required} onChange={v => updatePropagation('seed_pretreatment_required', v)} type="textarea" />
          <Field label="Germination method" value={propagation.germination_method} onChange={v => updatePropagation('germination_method', v)} type="textarea" />
          <Field label="Germination timeframe" value={propagation.germination_timeframe} onChange={v => updatePropagation('germination_timeframe', v)} />
          <Field label="Cutting viability" value={propagation.cutting_viability} onChange={v => updatePropagation('cutting_viability', v)} type="textarea" />
          <Field label="Cutting method" value={propagation.cutting_method} onChange={v => updatePropagation('cutting_method', v)} type="textarea" />
          <Field label="Other propagation methods" value={propagation.other_propagation_methods} onChange={v => updatePropagation('other_propagation_methods', v)} type="textarea" />
          <Field label="Post-germination care" value={propagation.post_germination_care} onChange={v => updatePropagation('post_germination_care', v)} type="textarea" />
          <Field label="Propagation difficulty notes" value={propagation.propagation_difficulty_notes} onChange={v => updatePropagation('propagation_difficulty_notes', v)} type="textarea" />
        </Section>
      )}
      {taperMove && (
        <Section title="Taper and Movement">
          <Field label="Natural taper tendency" value={taperMove.natural_taper_tendency} onChange={v => updateTaperMove('natural_taper_tendency', v)} type="textarea" />
          <Field label="Trunk movement potential" value={taperMove.trunk_movement_potential} onChange={v => updateTaperMove('trunk_movement_potential', v)} type="textarea" />
          <Field label="Best techniques" value={taperMove.best_techniques_for_species} onChange={v => updateTaperMove('best_techniques_for_species', v)} type="textarea" />
          <Field label="Notes" value={taperMove.notes} onChange={v => updateTaperMove('notes', v)} type="textarea" />
        </Section>
      )}
      {seasonal && (
        <Section title="Seasonal Maintenance">
          <Field label="Spring guide" value={seasonal.spring_maintenance_guide} onChange={v => updateSeasonal('spring_maintenance_guide', v)} type="textarea" />
          <Field label="Summer guide" value={seasonal.summer_maintenance_guide} onChange={v => updateSeasonal('summer_maintenance_guide', v)} type="textarea" />
          <Field label="Autumn guide" value={seasonal.autumn_maintenance_guide} onChange={v => updateSeasonal('autumn_maintenance_guide', v)} type="textarea" />
          <Field label="Winter guide" value={seasonal.winter_maintenance_guide} onChange={v => updateSeasonal('winter_maintenance_guide', v)} type="textarea" />
          <Field label="General maintenance notes" value={seasonal.general_maintenance_notes} onChange={v => updateSeasonal('general_maintenance_notes', v)} type="textarea" />
          <Field label="Spring care" value={seasonal.spring_care} onChange={v => updateSeasonal('spring_care', v)} type="textarea" />
          <Field label="Summer care" value={seasonal.summer_care} onChange={v => updateSeasonal('summer_care', v)} type="textarea" />
          <Field label="Autumn care" value={seasonal.autumn_care} onChange={v => updateSeasonal('autumn_care', v)} type="textarea" />
          <Field label="Winter care" value={seasonal.winter_care} onChange={v => updateSeasonal('winter_care', v)} type="textarea" />
        </Section>
      )}
      {advanced && (
        <Section title="Advanced and Expert">
          <Field label="pH target" value={advanced.ph_target} onChange={v => updateAdvanced('ph_target', v)} />
          <Field label="Back budding notes" value={advanced.backbudding_notes} onChange={v => updateAdvanced('backbudding_notes', v)} type="textarea" />
          <Field label="Ramification stages" value={advanced.ramification_stages} onChange={v => updateAdvanced('ramification_stages', v)} type="textarea" />
          <Field label="Root notes" value={advanced.root_notes} onChange={v => updateAdvanced('root_notes', v)} type="textarea" />
          <Field label="Hormonal model" value={advanced.hormonal_model} onChange={v => updateAdvanced('hormonal_model', v)} type="textarea" />
          <Field label="Needle control" value={advanced.needle_control} onChange={v => updateAdvanced('needle_control', v)} type="textarea" />
          <Field label="Climate notes" value={advanced.climate_notes} onChange={v => updateAdvanced('climate_notes', v)} type="textarea" />
          <Field label="Repotting season notes" value={advanced.repotting_season_notes} onChange={v => updateAdvanced('repotting_season_notes', v)} type="textarea" />
          <Field label="Styling biomechanics" value={advanced.styling_biomechanics} onChange={v => updateAdvanced('styling_biomechanics', v)} type="textarea" />
          <Field label="Morphology notes" value={advanced.morphology_notes} onChange={v => updateAdvanced('morphology_notes', v)} type="textarea" />
          <Field label="Cambial notes" value={advanced.cambial_notes} onChange={v => updateAdvanced('cambial_notes', v)} type="textarea" />
          <Field label="Seasonal physiology" value={advanced.seasonal_physiology} onChange={v => updateAdvanced('seasonal_physiology', v)} type="textarea" />
          <Field label="Energy model" value={advanced.energy_model} onChange={v => updateAdvanced('energy_model', v)} type="textarea" />
          <Field label="Acquisition and raw material" value={advanced.acquisition_raw_material} onChange={v => updateAdvanced('acquisition_raw_material', v)} type="textarea" />
          <Field label="Aesthetics and exhibition philosophy" value={advanced.aesthetics_exhibition_philosophy} onChange={v => updateAdvanced('aesthetics_exhibition_philosophy', v)} type="textarea" />
          <Field label="Advanced structural engineering" value={advanced.advanced_structural_engineering} onChange={v => updateAdvanced('advanced_structural_engineering', v)} type="textarea" />
          <Field label="Development years 1-3" value={advanced.development_years_1_3} onChange={v => updateAdvanced('development_years_1_3', v)} type="textarea" />
          <Field label="Development years 4-6" value={advanced.development_years_4_6} onChange={v => updateAdvanced('development_years_4_6', v)} type="textarea" />
          <Field label="Development years 7-8" value={advanced.development_years_7_8} onChange={v => updateAdvanced('development_years_7_8', v)} type="textarea" />
          <Field label="Development years 9-10" value={advanced.development_years_9_10} onChange={v => updateAdvanced('development_years_9_10', v)} type="textarea" />
        </Section>
      )}
        <Section title="Photos">
        <SpeciesImageGallery
        spNo={spNo as string}
        onSetReference={(url, attribution) => {
          setSpecies(prev => ({ ...prev, reference_photo: url, reference_photo_attribution: attribution }))
        }}
      />
      </Section>
      <Section title="Grower Verdicts">
        <GrowerVerdicts spNo={spNo as string} />
      </Section>
      <Section title="Variants">
        <VariantsSection spNo={spNo as string} />
      </Section>
      {regional && (
        <Section title="Regional Suitability">
          <Field label="Tropical suitability" value={regional.tropical_suitability} onChange={v => updateRegional('tropical_suitability', v)} />
          <Field label="Tropical notes" value={regional.tropical_notes} onChange={v => updateRegional('tropical_notes', v)} type="textarea" />
          <Field label="Tropical risk" value={regional.tropical_risk} onChange={v => updateRegional('tropical_risk', v)} />
          <Field label="Tropical training adjustments" value={regional.tropical_training_adjustments} onChange={v => updateRegional('tropical_training_adjustments', v)} type="textarea" />
          <Field label="Tropical soil modifier" value={regional.tropical_soil_modifier} onChange={v => updateRegional('tropical_soil_modifier', v)} type="textarea" />
          <Field label="Tropical watering modifier" value={regional.tropical_watering_modifier} onChange={v => updateRegional('tropical_watering_modifier', v)} type="textarea" />
          <Field label="Subtropical suitability" value={regional.subtropical_suitability} onChange={v => updateRegional('subtropical_suitability', v)} />
          <Field label="Subtropical notes" value={regional.subtropical_notes} onChange={v => updateRegional('subtropical_notes', v)} type="textarea" />
          <Field label="Subtropical risk" value={regional.subtropical_risk} onChange={v => updateRegional('subtropical_risk', v)} />
          <Field label="Subtropical training adjustments" value={regional.subtropical_training_adjustments} onChange={v => updateRegional('subtropical_training_adjustments', v)} type="textarea" />
          <Field label="Subtropical soil modifier" value={regional.subtropical_soil_modifier} onChange={v => updateRegional('subtropical_soil_modifier', v)} type="textarea" />
          <Field label="Subtropical watering modifier" value={regional.subtropical_watering_modifier} onChange={v => updateRegional('subtropical_watering_modifier', v)} type="textarea" />
          <Field label="Temperate suitability" value={regional.temperate_suitability} onChange={v => updateRegional('temperate_suitability', v)} />
          <Field label="Temperate notes" value={regional.temperate_notes} onChange={v => updateRegional('temperate_notes', v)} type="textarea" />
          <Field label="Temperate risk" value={regional.temperate_risk} onChange={v => updateRegional('temperate_risk', v)} />
          <Field label="Temperate training adjustments" value={regional.temperate_training_adjustments} onChange={v => updateRegional('temperate_training_adjustments', v)} type="textarea" />
          <Field label="Temperate soil modifier" value={regional.temperate_soil_modifier} onChange={v => updateRegional('temperate_soil_modifier', v)} type="textarea" />
          <Field label="Temperate watering modifier" value={regional.temperate_watering_modifier} onChange={v => updateRegional('temperate_watering_modifier', v)} type="textarea" />
          <Field label="Cold suitability" value={regional.cold_suitability} onChange={v => updateRegional('cold_suitability', v)} />
          <Field label="Cold notes" value={regional.cold_notes} onChange={v => updateRegional('cold_notes', v)} type="textarea" />
          <Field label="Cold risk" value={regional.cold_risk} onChange={v => updateRegional('cold_risk', v)} />
          <Field label="Cold training adjustments" value={regional.cold_training_adjustments} onChange={v => updateRegional('cold_training_adjustments', v)} type="textarea" />
          <Field label="Cold soil modifier" value={regional.cold_soil_modifier} onChange={v => updateRegional('cold_soil_modifier', v)} type="textarea" />
          <Field label="Cold watering modifier" value={regional.cold_watering_modifier} onChange={v => updateRegional('cold_watering_modifier', v)} type="textarea" />
          <Field label="Availability (Australia)" value={regional.availability_australia} onChange={v => updateRegional('availability_australia', v)} />
          <Field label="Availability notes" value={regional.availability_notes} onChange={v => updateRegional('availability_notes', v)} type="textarea" />
          <Field label="Nursery availability" value={regional.nursery_availability} onChange={v => updateRegional('nursery_availability', v)} />
          <Field label="Wild collection status" value={regional.wild_collection_status} onChange={v => updateRegional('wild_collection_status', v)} />
        </Section>
      )}
      {placement && (
        <Section title="Placement Matrix">
          <Field label="Full sun (A)" hint="8-10hrs — hot westerlies, turbulent gusts" value={placement.exposure_full_sun} onChange={v => updatePlacement('exposure_full_sun', v)} />
          <Field label="Morning sun (B)" hint="4-6hrs — gentle airflow, occasional gusts" value={placement.exposure_morning_sun} onChange={v => updatePlacement('exposure_morning_sun', v)} />
          <Field label="Dappled shade (C)" hint="2-4hrs — soft airflow, sheltered" value={placement.exposure_dappled_shade} onChange={v => updatePlacement('exposure_dappled_shade', v)} />
          <Field label="Full sun, windy (D)" hint="6-8hrs — consistent strong airflow, wind tunnel" value={placement.exposure_full_sun_windy} onChange={v => updatePlacement('exposure_full_sun_windy', v)} />
          <Field label="Full shade (G)" hint="0-2hrs — still air, high humidity, deep shade" value={placement.exposure_full_shade} onChange={v => updatePlacement('exposure_full_shade', v)} />
          <Field label="Variable, cold drainage (E)" hint="3-5hrs — cold air drainage, stagnant air (frost pocket)" value={placement.exposure_variable_e} onChange={v => updatePlacement('exposure_variable_e', v)} />
          <Field label="Variable, sheltered (F)" hint="2-6hrs — sheltered, minimal airflow" value={placement.exposure_variable_f} onChange={v => updatePlacement('exposure_variable_f', v)} />
          <Field label="SEQ notes" value={placement.seq_notes} onChange={v => updatePlacement('seq_notes', v)} type="textarea" />
          <Field label="National notes" value={placement.national_notes} onChange={v => updatePlacement('national_notes', v)} type="textarea" />
        </Section>
      )}
      {toxicity && (
        <Section title="Toxicity">
          <Field label="Toxicity level" value={toxicity.toxicity_level} onChange={v => updateToxicity('toxicity_level', v)} />
          {/* Three states, not two: blank means "not assessed" and must never be read as "No".
              A plain checkbox cannot show that, so each field is a small select. */}
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            {([
              ['toxic_to_humans', 'Toxic to humans'],
              ['toxic_to_pets', 'Toxic to pets'],
              ['toxic_to_livestock', 'Toxic to livestock'],
            ] as const).map(([field, label]) => (
              <label key={field} style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '15px', color: '#2b2620' }}>
                {label}
                <select
                  value={toxicity[field] === true ? 'yes' : toxicity[field] === false ? 'no' : ''}
                  onChange={e => updateToxicity(field, e.target.value === 'yes' ? true : e.target.value === 'no' ? false : null)}
                  style={{ padding: '6px 8px', border: '1px solid #ccc', borderRadius: 4, fontSize: '15px' }}
                >
                  <option value="">Not assessed</option>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </label>
            ))}
          </div>
          <Field label="Toxic parts" value={toxicity.toxic_parts} onChange={v => updateToxicity('toxic_parts', v)} type="textarea" />
          <Field label="Toxic principle" value={toxicity.toxic_principle} onChange={v => updateToxicity('toxic_principle', v)} />
          <Field label="Symptoms" value={toxicity.symptoms} onChange={v => updateToxicity('symptoms', v)} type="textarea" />
          <Field label="Severity notes" value={toxicity.severity_notes} onChange={v => updateToxicity('severity_notes', v)} type="textarea" />
          <Field label="First aid notes" value={toxicity.first_aid_notes} onChange={v => updateToxicity('first_aid_notes', v)} type="textarea" />
        </Section>
      )}
      <div style={{ marginTop: '24px', marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        {saveMessage && <span style={{fontSize:'14px',color:'#5c7a2a',fontWeight:600}}>{saveMessage}</span>}
        <button onClick={handleSave} disabled={saving} style={{marginLeft:'auto',background:'#3f5228',color:'#fdfaf3',padding:'16px 24px',borderRadius:'12px',fontWeight:700,width:'100%',fontSize:'17px',border:'none',cursor:'pointer',opacity:saving?0.5:1,boxShadow:'0 2px 10px rgba(63,82,40,0.2)'}}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </div>
  )
}
