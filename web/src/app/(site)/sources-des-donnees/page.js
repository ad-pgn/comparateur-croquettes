import LegalPage from '@/components/legal/LegalPage';
import { CONTACT_EMAIL, ODBL_URL, OPFF_URL } from '@/lib/legal';

export const metadata = {
  title: 'Sources des données',
  description:
    'D’où viennent les compositions et les prix de comparateur-croquettes, comment ils sont calculés, et leurs limites.',
};

/**
 * Data sources (US-22, RG-08): where the compositions and the prices come from, the attribution of Open Pet Food
 * Facts with its licence (ODbL), the calculations and their limits.
 */
export default function DataSourcesPage() {
  return (
    <LegalPage
      title="Sources des données"
      intro={<p>Aucune donnée n’est inventée : chaque information affichée a une source, et cette source est datée.</p>}
    >
      <section aria-labelledby="fiches">
        <h2 id="fiches">Compositions et analyses</h2>
        <p>
          La composition, les constituants analytiques et les additifs de chaque produit sont relevés sur l’étiquette
          publiée par le site officiel de la marque. Chaque fiche indique sa source, la date de consultation et un
          statut&nbsp;: «&nbsp;vérifié&nbsp;» ou «&nbsp;non vérifié&nbsp;».
        </p>
        <p>
          Une valeur absente de l’étiquette n’est jamais estimée&nbsp;: elle est affichée «&nbsp;Non déclaré&nbsp;».
        </p>
      </section>

      <section aria-labelledby="prix">
        <h2 id="prix">Prix</h2>
        <p>
          Les prix sont relevés à la main sur les sites des enseignes, avec la date du relevé. Ils sont indicatifs et
          peuvent avoir changé depuis&nbsp;: un relevé de plus de 90 jours est signalé «&nbsp;à actualiser&nbsp;».
        </p>
      </section>

      <section aria-labelledby="open-pet-food-facts">
        <h2 id="open-pet-food-facts">Open Pet Food Facts</h2>
        <p>
          Certaines fiches sont pré-remplies à partir d’<a href={OPFF_URL}>Open Pet Food Facts</a>, une base de données
          collaborative et libre sur les aliments pour animaux, puis vérifiées sur le site de la marque. Ces données
          sont mises à disposition sous la licence <a href={ODBL_URL}>Open Database License (ODbL)</a>. Les fiches
          concernées le mentionnent, avec le code-barres du produit dans cette base.
        </p>
      </section>

      <section aria-labelledby="calculs">
        <h2 id="calculs">Calculs</h2>
        <ul>
          <li>Prix au kilo = prix TTC ÷ poids net du format en kilogrammes, arrondi au centime.</li>
          <li>
            Valeur sur matière sèche = valeur brute × 100 ÷ (100 − humidité). Elle permet de comparer des produits plus
            ou moins humides&nbsp;; elle n’est calculée que si l’humidité figure sur l’étiquette.
          </li>
          <li>
            Dans le comparateur, les marques ▲ et ▼ signalent la valeur la plus haute et la plus basse d’une ligne, sans
            jugement&nbsp;: une valeur haute n’est pas forcément meilleure.
          </li>
        </ul>
      </section>

      <section aria-labelledby="limites">
        <h2 id="limites">Limites et signalement</h2>
        <p>
          Les informations du site sont indicatives et ne remplacent pas l’avis d’un vétérinaire. Une erreur, une
          composition qui a changé ou un prix dépassé peuvent être signalés à l’adresse{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </section>
    </LegalPage>
  );
}
