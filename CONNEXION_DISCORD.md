# Paiements automatiques Okina

## Mise en place

1. Sauvegarder la base Netlify. Appliquer dans l’ordre les migrations SQL non encore appliquées, notamment `20261230160000_automatic_payments/migration.sql`. Ne pas supprimer les tables existantes.
2. Dans les variables serveur Netlify, conserver `BOT_API_URL` (URL HTTPS canonique du bot, sans /api/orders) et `API_SECRET_KEY` (identique au bot).
3. Créer une application PayPal REST sur https://developer.paypal.com/dashboard/ et renseigner `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` et `PAYPAL_MODE`. Utiliser `sandbox` pour les essais et `live` pour les vrais paiements. Ces valeurs doivent rester côté serveur.
4. Configurer l’adresse publique Litecoin dans l’espace gérant et garder la devise EUR. Le suivi utilise l’API publique BlockCypher et attend 6 confirmations. Le montant exact inclut une petite variation unique pour associer le paiement à la commande. Le client doit envoyer le montant exact sur le réseau Litecoin.
5. Redéployer le site. Les fonctions planifiées Netlify vérifient les commandes toutes les 5 minutes. Vérifier que les fonctions planifiées sont disponibles sur le forfait et activées sur le déploiement de production.
6. Vérifier que le bot affiche `[shop API] Route /api/orders disponible.` et écoute sur le port principal de Bot-Hosting avec `API_HOST=0.0.0.0`.

## Fonctionnement

PayPal utilise Checkout REST et la capture vérifiée côté serveur. Le retour du navigateur seul ne valide jamais le paiement. Le suivi périodique vérifie aussi les commandes si le navigateur est fermé. Les commandes en attente depuis plus de 7 jours nécessitent une intervention du gérant.

Litecoin vérifie le montant exact reçu à l’adresse de la commande et la date de réception. Une transaction ne peut être attribuée deux fois. Les paiements fractionnés, arrondis par le portefeuille ou envoyés après expiration du suivi demandent une vérification manuelle. L’API publique peut limiter le trafic ou être indisponible.

Le ticket est créé par l’API existante du bot. Si le bot est indisponible, la fonction réessaie. Le gérant conserve la confirmation manuelle comme recours après vérification des fonds. L’ID Discord saisi par le client n’est pas authentifié. Sans ID, le ticket reste réservé au staff.

## Essai

Tester d’abord PayPal en sandbox avec deux comptes de test. Vérifier la commande dans l’espace gérant et le ticket Discord après capture. Pour Litecoin, vérifier le montant exact, l’adresse, puis les confirmations sur la chaîne. Ne jamais placer de secret, token Discord ou clé privée dans GitHub ou le navigateur.
