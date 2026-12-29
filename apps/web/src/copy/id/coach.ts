import type { SkillId } from "@moonrise/engine"

export const coachSkills: Readonly<Record<SkillId, { readonly name: string; readonly effect: string }>> = {
  fast_start: { name: "Start Kencang", effect: "+1,0 OVR di pekan 1\u20133" },
  closer: { name: "Penentu", effect: "+2,0 OVR di game terakhir yang mungkin dalam satu seri" },
  giant_slayer: {
    name: "Anti Unggulan",
    effect: "+1,5 OVR kalau OVR lawan minimal 3,0 lebih tinggi sebelum bonus ini",
  },
  playoff_mode: { name: "Mode Playoff", effect: "+1,0 OVR di playoff liga" },
  bounce_back: { name: "Bangkit", effect: "+1,5 OVR kalau seri timmu sebelumnya di musim ini kalah" },
  steady_hand: { name: "Tangan Dingin", effect: "Form negatif pemain inti dibagi dua, pecahan dibuang" },
  talent_scout: { name: "Pencari Bakat", effect: "Pemain inti berating 78 ke bawah mendapat +2 rating" },
  world_stage: { name: "Panggung Dunia", effect: "+1,5 OVR di Kejuaraan Purnama" },
}
