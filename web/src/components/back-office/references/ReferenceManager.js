'use client';

import { findReference } from '@/lib/references';
import ListManager from '../lists/ListManager';
import ReferenceNav from './ReferenceNav';

/**
 * One reference list of the back office (US-18), with the navigation between the six lists.
 *
 * @param {object} props
 * @param {string} props.slug Name of the list, e.g. `ingredients`.
 */
export default function ReferenceManager({ slug }) {
  return (
    <ListManager definition={findReference(slug)} title="Référentiels" navigation={<ReferenceNav current={slug} />} />
  );
}
