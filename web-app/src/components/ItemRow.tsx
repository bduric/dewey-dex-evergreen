import React from 'react';
import { Link } from 'react-router-dom';
import { CatalogItem } from '@shared/types/catalog';
import LazyImage from './ui/LazyImage';

interface ItemRowProps {
  title: string;
  items: CatalogItem[];
}

const ItemRow: React.FC<ItemRowProps> = ({ title, items }) => {
  return (
    <div className="row-container">
      <h2 className="row-title">{title}</h2>
      <div className="row-items">
        {items.map((item) => (
          <Link 
            key={item.id} 
            to={`/catalog/${item.id}`} 
            className="item-card"
          >
            <div className="relative">
              <LazyImage 
                src={item.coverImageUrl || '/placeholder-cover.jpg'} 
                alt={item.title}
                className="w-full h-auto rounded"
              />
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black p-2">
                <h3 className="text-sm font-semibold truncate">{item.title}</h3>
                <p className="text-xs text-gray-300 truncate">
                  {item.authors.join(', ')}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default ItemRow;