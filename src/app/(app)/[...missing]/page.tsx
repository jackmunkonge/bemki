import { notFound } from 'next/navigation';

/** Addresses that match nothing, so "This page doesn’t exist" shows inside the app's frame. */
export default function Missing() {
  notFound();
}
