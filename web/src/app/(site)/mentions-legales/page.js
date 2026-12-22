import Link from 'next/link';
import LegalPage from '@/components/legal/LegalPage';
import { CONTACT_EMAIL, HOSTING, PUBLISHER } from '@/lib/legal';

export const metadata = {
  title: 'Mentions légales',
  description: 'Éditeur, hébergeur, propriété intellectuelle et crédits du site comparateur-croquettes.',
};

/** Legal notice (US-22, LCEN article 6): publisher, host, intellectual property, credits and liability. */
export default function LegalNoticePage() {
  return (
    <LegalPage title="Mentions légales">
      <section aria-labelledby="editeur">
        <h2 id="editeur">Éditeur</h2>
        <p>
          Le site comparateur-croquettes est édité par {PUBLISHER}, à titre personnel et non professionnel, dans le
          cadre d’un projet de formation au titre professionnel Développeur web et web mobile.
        </p>
        <p>
          Le site n’a aucun but commercial&nbsp;: il ne vend rien, ne contient aucune publicité et aucun lien affilié.
          Les marques présentées ne rémunèrent pas le site.
        </p>
        <p>Directeur de la publication&nbsp;: {PUBLISHER}.</p>
        <p>
          Contact&nbsp;: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      </section>

      <section aria-labelledby="hebergement">
        <h2 id="hebergement">Hébergement</h2>
        {HOSTING ? (
          <p>
            {HOSTING.name}, {HOSTING.address}, {HOSTING.phone} — <a href={HOSTING.website}>{HOSTING.website}</a>
          </p>
        ) : (
          <p>L’hébergeur du site sera indiqué ici lors de sa mise en ligne.</p>
        )}
      </section>

      <section aria-labelledby="propriete">
        <h2 id="propriete">Propriété intellectuelle</h2>
        <p>
          Les noms des marques et des gammes cités appartiennent à leurs titulaires. Ils sont utilisés uniquement pour
          identifier les produits comparés. Aucune image de produit ni d’emballage n’est reproduite.
        </p>
        <p>
          L’origine des compositions et des prix est détaillée sur la page{' '}
          <Link href="/sources-des-donnees">Sources des données</Link>.
        </p>
      </section>

      <section aria-labelledby="credits">
        <h2 id="credits">Crédits</h2>
        <ul>
          <li>
            Logo&nbsp;: créé avec un service de génération d’images par intelligence artificielle (OpenAI), puis
            vectorisé.
          </li>
          <li>
            Icônes&nbsp;: <a href="https://lucide.dev">Lucide</a>, sous licence ISC.
          </li>
          <li>
            Police&nbsp;: <a href="https://fonts.google.com/specimen/Source+Sans+3">Source Sans 3</a>, sous licence SIL
            Open Font License, hébergée par le site lui-même.
          </li>
        </ul>
      </section>

      <section aria-labelledby="responsabilite">
        <h2 id="responsabilite">Responsabilité</h2>
        <p>
          Les informations du site sont indicatives et ne remplacent pas l’avis d’un vétérinaire. Les compositions et
          les prix peuvent changer&nbsp;: chaque fiche indique la date de sa source et chaque prix la date de son
          relevé.
        </p>
        <p>
          Une erreur peut être signalée à l’adresse <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>

      <section aria-labelledby="donnees-personnelles">
        <h2 id="donnees-personnelles">Données personnelles</h2>
        <p>
          Le traitement des données personnelles et l’usage du cookie de connexion sont décrits dans la{' '}
          <Link href="/confidentialite">politique de confidentialité</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
