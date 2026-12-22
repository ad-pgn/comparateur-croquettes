import Link from 'next/link';
import LegalPage from '@/components/legal/LegalPage';
import {
  CNIL_COMPLAINT_URL,
  CONTACT_EMAIL,
  EMAIL_SERVICE,
  HOSTING,
  INACTIVITY_YEARS,
  legalDate,
  PRIVACY_POLICY_UPDATED,
  PUBLISHER,
  RESET_LINK_MINUTES,
  SESSION_HOURS,
} from '@/lib/legal';
import styles from '@/components/legal/LegalPage.module.scss';

export const metadata = {
  title: 'Politique de confidentialité',
  description:
    'Données collectées par comparateur-croquettes, pourquoi, pendant combien de temps, et comment exercer vos droits.',
};

/**
 * Privacy policy (US-22, articles 12 to 14 of the GDPR): controller, data with their purpose, legal basis and
 * retention, cookie, recipients and rights. The periods come from `lib/legal.js`, the same as the API.
 */
export default function PrivacyPolicyPage() {
  const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;
  return (
    <LegalPage
      title="Politique de confidentialité"
      intro={
        <>
          <p className={styles.updated}>Dernière mise à jour&nbsp;: {legalDate(PRIVACY_POLICY_UPDATED)}</p>
          <p>
            Le site ne collecte que les données nécessaires à son fonctionnement. Un visiteur sans compte peut consulter
            et comparer les croquettes sans donner aucune donnée personnelle.
          </p>
        </>
      }
    >
      <section aria-labelledby="responsable">
        <h2 id="responsable">Responsable du traitement</h2>
        <p>
          {PUBLISHER}, éditeur du site, est responsable du traitement des données personnelles. Contact&nbsp;: {mail}
        </p>
      </section>

      <section aria-labelledby="donnees">
        <h2 id="donnees">Données collectées</h2>
        <p>
          Ces données sont nécessaires au service que vous demandez en créant un compte (article 6, paragraphe 1, b du
          RGPD), sauf la limitation des tentatives, fondée sur l’intérêt légitime de protéger le site et ses membres
          (article 6, paragraphe 1, f).
        </p>
        <dl>
          <div>
            <dt>Votre compte</dt>
            <dd>
              <p>
                Adresse e-mail, empreinte du mot de passe (le mot de passe lui-même n’est jamais conservé), rôle, dates
                de création du compte, d’acceptation de cette politique et de dernière connexion.
              </p>
              <p>Pour créer votre compte, vous connecter et protéger l’accès à vos données.</p>
              <p>
                Conservées jusqu’à la suppression du compte. Un compte sans connexion depuis {INACTIVITY_YEARS} ans est
                supprimé automatiquement, avec toutes ses données.
              </p>
            </dd>
          </div>
          <div>
            <dt>Vos favoris, comparaisons et recherches enregistrées</dt>
            <dd>
              <p>Pour retrouver les produits et les recherches que vous avez choisis.</p>
              <p>Supprimables à tout moment depuis votre espace membre, et supprimés avec le compte.</p>
            </dd>
          </div>
          <div>
            <dt>Vos sessions de connexion</dt>
            <dd>
              <p>
                Un identifiant aléatoire et une date d’expiration, conservés sur le serveur, pour vous garder connecté.
              </p>
              <p>
                Supprimées à la déconnexion, ou après {SESSION_HOURS} heures sans activité. Changer de mot de passe
                ferme vos autres sessions&nbsp;; réinitialiser le mot de passe ou supprimer le compte les ferme toutes.
              </p>
            </dd>
          </div>
          <div>
            <dt>La réinitialisation du mot de passe</dt>
            <dd>
              <p>
                L’empreinte d’un lien à usage unique, envoyé par e-mail à votre adresse quand vous en faites la demande.
              </p>
              <p>Valable {RESET_LINK_MINUTES} minutes, et inutilisable une fois utilisé.</p>
            </dd>
          </div>
          <div>
            <dt>Votre adresse IP</dt>
            <dd>
              <p>
                Utilisée pour limiter les tentatives répétées&nbsp;: inscription, connexion, mot de passe oublié,
                modification ou suppression du compte, export des données.
              </p>
              <p>
                Gardée en mémoire pendant 15 minutes à 1 heure, puis oubliée&nbsp;: le site ne l’enregistre dans aucune
                base de données.
              </p>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="navigateur">
        <h2 id="navigateur">Données gardées dans votre navigateur</h2>
        <p>
          Les produits que vous choisissez de comparer (4 au plus) sont gardés dans le stockage local de votre
          navigateur (<span lang="en">localStorage</span>), pour que la sélection vous suive de page en page. Elle ne
          contient que des identifiants de produits, aucune donnée personnelle, et reste sur votre appareil. Pour
          l’effacer, retirez les produits de la sélection, ou effacez les données du site dans votre navigateur.
        </p>
      </section>

      <section aria-labelledby="cookies">
        <h2 id="cookies">Cookies</h2>
        <p>
          Le site dépose un seul cookie, <code>cc_session</code>, et seulement quand vous vous connectez ou créez un
          compte. Il contient l’identifiant de votre session et sert uniquement à vous garder connecté&nbsp;: il est
          strictement nécessaire au service, et n’a donc pas besoin de votre consentement. Il est supprimé à la
          déconnexion.
        </p>
        <p>
          Aucun cookie publicitaire, de mesure d’audience ou de réseau social n’est utilisé. La police du site est
          hébergée par le site lui-même&nbsp;: votre navigateur ne contacte aucun service tiers.
        </p>
      </section>

      <section aria-labelledby="destinataires">
        <h2 id="destinataires">Destinataires</h2>
        <p>
          Seul l’administrateur du site accède à vos données. Elles ne sont ni vendues, ni cédées, ni utilisées à des
          fins publicitaires.
        </p>
        {HOSTING && EMAIL_SERVICE ? (
          <p>
            Prestataires techniques&nbsp;: {HOSTING.name}, qui héberge le site, et{' '}
            {`${EMAIL_SERVICE.name} (${EMAIL_SERVICE.country})`}, qui envoie les e-mails de réinitialisation du mot de
            passe.
          </p>
        ) : (
          <p>
            L’hébergeur du site et le service d’envoi des e-mails de réinitialisation du mot de passe seront indiqués
            ici lors de la mise en ligne du site.
          </p>
        )}
      </section>

      <section aria-labelledby="securite">
        <h2 id="securite">Sécurité</h2>
        <p>
          Les échanges sont chiffrés (HTTPS). Les mots de passe sont conservés sous forme d’empreinte (Argon2id), les
          tentatives répétées sont limitées, et le cookie de connexion n’est pas lisible par les scripts de la page.
        </p>
      </section>

      <section aria-labelledby="droits">
        <h2 id="droits">Vos droits</h2>
        <p>Vous pouvez exercer vos droits directement depuis votre espace membre&nbsp;:</p>
        <ul>
          <li>
            accès et portabilité&nbsp;: «&nbsp;Télécharger mes données&nbsp;», dans{' '}
            <Link href="/mon-compte/informations">Mes informations</Link>, vous donne toutes vos données dans un fichier
            JSON&nbsp;;
          </li>
          <li>rectification&nbsp;: modifiez votre adresse e-mail dans «&nbsp;Mes informations&nbsp;»&nbsp;;</li>
          <li>
            effacement&nbsp;: «&nbsp;Supprimer mon compte&nbsp;», dans <Link href="/mon-compte">Mon compte</Link>,
            supprime le compte et toutes ses données.
          </li>
        </ul>
        <p>
          Pour toute autre demande (opposition, limitation, question sur vos données), écrivez à {mail}. Une réponse
          vous est apportée dans un délai d’un mois.
        </p>
        <p>
          Vous pouvez aussi adresser une réclamation à la CNIL&nbsp;:{' '}
          <a href={CNIL_COMPLAINT_URL}>{CNIL_COMPLAINT_URL}</a>.
        </p>
      </section>

      <section aria-labelledby="modifications">
        <h2 id="modifications">Modifications</h2>
        <p>
          Cette politique peut évoluer avec le site. La date de sa dernière mise à jour est indiquée en haut de cette
          page.
        </p>
      </section>
    </LegalPage>
  );
}
