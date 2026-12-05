# Petit Slime

Petit jeu de survie en 3D dans le navigateur, construit avec Three.js. Le serveur local est écrit avec Node.js ; aucune compilation n’est nécessaire.

## Prérequis

Il faut installer :

- **Git**, pour télécharger le projet.
- **Node.js LTS** et npm, installés avec Node.js. Node.js 20 ou plus récent est recommandé.
- Un navigateur récent compatible avec WebGL, par exemple Firefox, Chrome ou Edge.

Téléchargements officiels : [Git](https://git-scm.com/downloads) et [Node.js](https://nodejs.org/).

Vérifier l’installation dans un terminal :

```sh
git --version
node --version
npm --version
```

## Installation et lancement

Dans un terminal, télécharge le dépôt et installe ses dépendances :

```sh
git clone https://github.com/Binixe/Jeu.git
cd Jeu
npm install
```

Démarre ensuite le serveur :

```sh
npm start
```

Le terminal indique l’adresse du serveur. Par défaut, ouvre **http://localhost:3000/** dans ton navigateur. Laisse le terminal ouvert pendant que tu joues. Pour arrêter le serveur, reviens au terminal et appuie sur `Ctrl+C`.

Si le port 3000 est déjà utilisé, lance le serveur sur le port 3001 :

```sh
PORT=3001 npm start
```

Sous PowerShell, utilise plutôt :

```powershell
$env:PORT=3001
npm start
```

Puis ouvre http://localhost:3001/.

## Windows avec WSL et Debian

Cette procédure installe Debian dans WSL sur Windows. Ouvre **PowerShell en tant qu’administrateur**, puis installe WSL et Debian :

```powershell
wsl --install -d Debian
```

Redémarre Windows si demandé, puis lance **Debian** depuis le menu Démarrer. Au premier lancement, crée le nom d’utilisateur et le mot de passe Linux demandés.

Dans le terminal Debian, installe Git et les outils nécessaires à Node.js :

```sh
sudo apt update
sudo apt install -y git curl ca-certificates
```

Installe Node.js LTS avec nvm :

```sh
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install --lts
nvm use --lts
```

Vérifie que `node` et `npm` répondent, puis télécharge et lance le jeu depuis le système de fichiers Linux :

```sh
node --version
npm --version
mkdir -p ~/projets
cd ~/projets
git clone https://github.com/Binixe/Jeu.git
cd Jeu
npm install
npm start
```

Pendant que le serveur tourne dans Debian, ouvre **http://localhost:3000/** dans le navigateur Windows. WSL 2 transmet normalement ce port automatiquement. Garde le projet dans `~/projets` plutôt que dans `/mnt/c` pour de meilleures performances. Pour arrêter le serveur, utilise `Ctrl+C` dans Debian.

## Contrôles

- `ZQSD` (AZERTY), `WASD` (QWERTY) ou les flèches : déplacer le slime dans la direction correspondante à l’écran.
- `Maj` maintenue pendant le déplacement pour courir.
- Appuie sur `C` pour t’accroupir et te déplacer plus discrètement. Appuie à nouveau pour te relever.
- Une fois accroupi, maintiens `Maj` pour courir. C’est plus bruyant que la marche accroupie et plus discret que la course debout.
- Molette ou boutons **+** et **−** : régler le zoom de la caméra isométrique.
- `E` près d’une porte : entrer ou sortir. Près d’un meuble, `E` permet de le fouiller et affiche le nom de l’objet récupéré.
- Les maisons ont un salon et une cuisine au rez-de-chaussée, ainsi que deux chambres à l’étage. Appuie sur `E` près de l’escalier pour monter ou descendre.
- `Espace` : repousser un slime zombie à portée ou se dégager d’une saisie.
- Clic gauche : attaquer au corps à corps ou tirer si une arme à feu est équipée.
- Maintiens le clic droit pour orienter le personnage vers le curseur, même en te déplaçant ou sans arme équipée. Relâche pour reprendre l’orientation selon le déplacement.
- Le cercle de dispersion des armes à feu s’élargit en mouvement. Le fusil à pompe tire six plombs, a une portée plus courte et tire moins vite que le pistolet.
- Les zombies ont 70, 100 ou 125 PV. Leur barre apparaît brièvement après un coup. Au pistolet, un tir à la tête inflige le double des dégâts, tandis qu’un tir aux jambes inflige moins de dégâts et ralentit le zombie.
- Le bouton **Inventaire** ou la touche `I` ouvre le sac. `Échap` le ferme. Tu peux y manger, boire, te soigner, équiper des objets ou les déposer.
- Le bouton **Santé** ou `H` ouvre la fenêtre de vitalité et de blessures. `Échap` la ferme.
- `R` : recommencer après une défaite.

Les zombies peuvent te repérer dans leur champ de vision et entendre tes pas à proximité. Ils entendent les courses et les tirs de plus loin. Les bâtiments masquent la vue et atténuent le bruit. Un zombie alerté se dirige vers la dernière position qu’il a repérée.

## Faim et soif

Les icônes de faim et de soif apparaissent à droite de l’écran quand la satiété ou l’hydratation tombe à 75 %. Si l’une de ces réserves se vide, tu perds de la vitalité chaque seconde.

Fouille les meubles pour trouver à manger et des bouteilles d’eau. Ouvre l’inventaire et clique sur **Manger** ou **Boire** pour récupérer.

Les zombies peuvent infliger des égratignures, des lacérations ou des morsures. Chaque type de blessure a son icône, et l’éclair signale la douleur. Un soin retire une blessure, en commençant par la plus grave.

Les morsures font perdre 2 PV par seconde et les lacérations 1 PV par seconde. Les pertes s’additionnent. L’icône de saignement disparaît quand toutes les blessures qui saignent ont été soignées.

## Inventaire

La charge maximale est de **6 kg**, équipement compris. Si un objet dépasse la capacité du sac, il reste dans le meuble. Un objet déposé peut être ramassé depuis la section **Au sol à proximité** en revenant à l’endroit où tu l’as laissé.

Les couteaux se placent dans la **Main principale** et les vêtements dans la **Tenue**. Déséquiper un objet le remet dans le sac.

## Structure du projet

| Fichier ou dossier | À modifier pour… |
| --- | --- |
| `index.html` et `styles/game.css` | Changer les panneaux, les icônes et la présentation. |
| `src/main.js` | Modifier la boucle du jeu, le combat ou les interactions entre les systèmes. |
| `src/gameplay/` | Régler les objets, les besoins du slime et les dégâts de saignement. |
| `src/world/` | Changer le plan de la ville, les bâtiments, les meubles, leur butin ou les collisions. |
| `src/actors/` | Modifier les modèles du slime et des zombies ou l’animation du bandage. |
| `src/ui/` | Modifier les fenêtres de santé et d’inventaire, et les icônes d’état. |
| `src/input/` et `src/render/` | Ajuster le zoom, le cadrage isométrique et la transparence des obstacles. |
| `server.js` | Modifier le serveur de fichiers utilisé par `npm start`. |

Le navigateur charge les modules JavaScript directement. Le projet fonctionne sans étape de compilation.
