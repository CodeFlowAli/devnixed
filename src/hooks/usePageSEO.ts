import { useEffect } from 'react';
import {
  CONTACT_DETAILS,
  CONTACT_FAQS,
  FEATURES_FAQS,
  PRICING_PLANS,
} from '../data/siteContent';
import { BLOG_POSTS } from '../data/blogPosts';
import { PageId } from '../types';

interface PageSEOConfig {
  title: string;
  description: string;
  robots: string;
  buildSchema: (canonicalUrl: string) => Record<string, unknown>;
}

const ORGANIZATION_SCHEMA = {
  '@type': 'Organization',
  name: 'DevNix Pro',
  url: CONTACT_DETAILS.companyUrl,
  brand: 'DevNixEdu',
  email: CONTACT_DETAILS.generalEmail,
  telephone: CONTACT_DETAILS.phoneIntl,
  address: {
    '@type': 'PostalAddress',
    streetAddress: CONTACT_DETAILS.address,
    addressLocality: CONTACT_DETAILS.city,
    addressCountry: 'PK',
  },
};

function buildFaqSchema(items: { question: string; answer: string }[]) {
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

const PAGE_SEO_MAP: Record<PageId, PageSEOConfig> = {
  home: {
    title: 'DevNixEdu — Smart School Management Software',
    description:
      'Manage students, teachers, attendance, fee collection, exams, and reports in one multi-school SaaS platform by DevNix Pro. Request a free demo today.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'WebSite',
          name: 'DevNixEdu',
          url,
          description:
            'Smart school management software by DevNix Pro for multi-school administration.',
        },
        {
          '@type': 'SoftwareApplication',
          name: 'DevNixEdu',
          url,
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Web Browser',
          description:
            'Manage students, teachers, attendance, fee collection, examinations, and academic records through one centralized multi-school SaaS platform.',
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'PKR',
            lowPrice: '1999',
            highPrice: '5999',
            offerCount: '3',
          },
        },
      ],
    }),
  },
  about: {
    title: 'About DevNixEdu — School Management by DevNix Pro',
    description:
      'Discover DevNixEdu by DevNix Pro—our mission, vision, and practical approach to simplifying school administration with multi-school SaaS technology.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'AboutPage',
          name: 'About DevNixEdu',
          url,
          description:
            'Learn about DevNixEdu, a multi-school SaaS management platform developed by DevNix Pro.',
        },
      ],
    }),
  },
  features: {
    title: 'DevNixEdu Features — Complete School ERP Modules',
    description:
      'Explore all 8 DevNixEdu school management modules: student profiles, teachers, attendance, fee receipts, examinations, classes, reports, and admin dashboard.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'WebPage',
          name: 'DevNixEdu Features',
          url,
          description:
            'Complete school management module suite including students, teachers, attendance, fees, exams, classes, reports, and role-based access.',
        },
        buildFaqSchema(FEATURES_FAQS),
      ],
    }),
  },
  pricing: {
    title: 'DevNixEdu Pricing — Flexible School Plans in PKR',
    description:
      'Compare affordable DevNixEdu school software plans starting at PKR 1,999/month. Save 10% on yearly billing or estimate costs with our pricing calculator.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'SoftwareApplication',
          name: 'DevNixEdu',
          url,
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Web Browser',
          offers: PRICING_PLANS.filter((p) => p.monthlyPrice).map((plan) => ({
            '@type': 'Offer',
            name: plan.name,
            description: plan.description,
            price: String(plan.monthlyPrice),
            priceCurrency: 'PKR',
            availability: 'https://schema.org/InStock',
          })),
        },
      ],
    }),
  },
  blog: {
    title: 'DevNixEdu Blog — School Management Insights & Guides',
    description:
      'Read practical school management articles by DevNix Pro covering digital administration, fee collection, daily attendance tracking, and multi-school SaaS.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'Blog',
          name: 'DevNixEdu Blog',
          url,
          description:
            'Practical guides and insights on modern school administration, fee management, classroom attendance, and multi-school SaaS technology.',
          blogPost: BLOG_POSTS.map((post) => ({
            '@type': 'BlogPosting',
            headline: post.title,
            description: post.excerpt,
            datePublished: post.isoDate,
            author: {
              '@type': 'Organization',
              name: post.author,
            },
            articleSection: post.category,
          })),
        },
      ],
    }),
  },
  contact: {
    title: 'Contact DevNixEdu — Request a Free School Demo',
    description:
      'Contact the DevNixEdu team by DevNix Pro. Book a personalized school software demo, request custom pricing, or send us an enquiry online.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'ContactPage',
          name: 'Contact DevNixEdu',
          url,
          description:
            'Get in touch with DevNixEdu for school software demos, pricing enquiries, and technical support.',
        },
        buildFaqSchema(CONTACT_FAQS),
      ],
    }),
  },
  legal: {
    title: 'Legal & Policies — DevNix Pro & DevNixEdu',
    description:
      'Official Privacy Policy, Terms & Conditions, Refund Policy, Cookie Policy, Data Protection Policy, and Acceptable Use Policy for DevNix Pro and DevNixEdu.',
    robots: 'index, follow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@graph': [
        ORGANIZATION_SCHEMA,
        {
          '@type': 'WebPage',
          name: 'DevNix Pro & DevNixEdu Legal Policies',
          url,
          description:
            'Combined legal and compliance documentation for DevNix Pro and DevNixEdu school management software.',
        },
      ],
    }),
  },
  login: {
    title: 'Sign In — DevNixEdu School Management Portal',
    description:
      'Authorized role-based sign-in portal for DevNixEdu School Administrators, Teachers, Accountants, Parents, and Students.',
    robots: 'noindex, nofollow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'DevNixEdu Portal Sign In',
      url,
    }),
  },
  dashboard: {
    title: 'School Dashboard — DevNixEdu Management Portal',
    description:
      'Interactive DevNixEdu school administration dashboard for managing students, teachers, attendance, fee receipts, and examination results.',
    robots: 'noindex, nofollow',
    buildSchema: (url) => ({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'DevNixEdu School Dashboard',
      url,
      applicationCategory: 'EducationalApplication',
    }),
  },
};

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function usePageSEO(activePage: PageId) {
  useEffect(() => {
    const config = PAGE_SEO_MAP[activePage] || PAGE_SEO_MAP.home;
    const baseUrl = window.location.origin + window.location.pathname;
    const canonicalUrl = activePage === 'home' ? baseUrl : `${baseUrl}#${activePage}`;

    document.title = config.title;
    upsertMetaTag('name', 'description', config.description);
    upsertMetaTag('name', 'robots', config.robots);
    upsertMetaTag('property', 'og:title', config.title);
    upsertMetaTag('property', 'og:description', config.description);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('name', 'twitter:title', config.title);
    upsertMetaTag('name', 'twitter:description', config.description);
    upsertCanonicalLink(canonicalUrl);

    let script = document.getElementById('devnixedu-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'devnixedu-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(config.buildSchema(canonicalUrl));
  }, [activePage]);
}
