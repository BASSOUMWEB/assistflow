// UNE seule source pour l'avatar officiel de LUNA. Pour le changer, remplacer ce fichier image
// (ou cette ligne) : tous les écrans qui représentent LUNA (accueil, discussion, appel, connexion,
// tableau de bord...) passent par le composant <LunaAvatar />.
//
// Fichier : public/luna-avatar.jpg — recadrage carré (visage, lunettes, cheveux, cou robotique) de
// l'image officielle fournie, SANS les panneaux holographiques du décor (ils affichent des « systèmes
// actifs » qui ne sont pas tous en service). Si le fichier est absent, <LunaAvatar /> affiche un repère
// neutre bleu/cyan — jamais l'ancien avatar.
export const LUNA_AVATAR_SRC = '/luna-avatar.jpg'
