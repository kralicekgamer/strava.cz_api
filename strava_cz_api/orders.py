"""S4 posílá pouze změněné položky jako escapovaný XML dataset VFPData."""

from datetime import datetime
from xml.sax.saxutils import escape


def iso_date(value):
    if "." in value:
        return datetime.strptime(value, "%d.%m.%Y").date().isoformat()
    return datetime.strptime(value, "%Y-%m-%d").date().isoformat()


_SCHEMA = """<?xml version="1.0" encoding="UTF-8"?>
<VFPData>
<xsd:schema xmlns:xsd="http://www.w3.org/2001/XMLSchema"
            xmlns:msdata="urn:schemas-microsoft-com:xml-msdata" id="VFPData">
  <xsd:element name="VFPData" msdata:IsDataSet="true">
    <xsd:complexType>
      <xsd:choice maxOccurs="unbounded">
        <xsd:element name="rozpisobjednavek" minOccurs="0" maxOccurs="unbounded">
          <xsd:complexType>
            <xsd:sequence>
              <xsd:element name="datum" type="xsd:date"/>
              <xsd:element name="druh">
                <xsd:simpleType><xsd:restriction base="xsd:string">
                  <xsd:maxLength value="1"/>
                </xsd:restriction></xsd:simpleType>
              </xsd:element>
              <xsd:element name="pocet">
                <xsd:simpleType><xsd:restriction base="xsd:decimal">
                  <xsd:totalDigits value="5"/><xsd:fractionDigits value="0"/>
                </xsd:restriction></xsd:simpleType>
              </xsd:element>
            </xsd:sequence>
          </xsd:complexType>
        </xsd:element>
      </xsd:choice>
      <xsd:anyAttribute namespace="http://www.w3.org/XML/1998/namespace" processContents="lax"/>
    </xsd:complexType>
  </xsd:element>
</xsd:schema>"""


def orders_xml(changes):
    rows = []
    seen = set()
    for item in changes:
        datum = iso_date(item["datum"])
        druh, pocet = item["druh"], item["pocet"]
        if not isinstance(druh, str) or len(druh.strip()) != 1 or len(druh) != 1:
            raise ValueError("S4 vyžaduje jednoznakový druh jídla.")
        if type(pocet) is not int or not 0 <= pocet <= 99999:
            raise ValueError("Počet musí být celé číslo od 0 do 99999.")
        if (datum, druh) in seen:
            raise ValueError("Duplicitní druh jídla pro stejný den.")
        seen.add((datum, druh))
        rows.append(f"<rozpisobjednavek><datum>{datum}</datum><druh>{escape(druh)}</druh>"
                    f"<pocet>{pocet}</pocet></rozpisobjednavek>")
    if not rows:
        raise ValueError("Chybí změny objednávek.")
    return escape("\n".join([_SCHEMA, *rows, "</VFPData>"]))
